"use client";

import { useEffect, useState } from "react";
import Papa from "papaparse";
import { importTransactions, type ParsedImportRow } from "@/lib/actions/import";
import { runServerAction } from "@/lib/runServerAction";
import { parseAmountToCents } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Account = { id: string; name: string };

const DATE_FORMATS = ["DD/MM/AAAA", "AAAA-MM-DD", "DD-MM-AAAA"] as const;
type DateFormat = (typeof DATE_FORMATS)[number];

// Portuguese bank exports (e.g. CGD's "Consultar saldos e movimentos") are
// routinely ISO-8859-1/Windows-1252, not UTF-8 — reading them as UTF-8 turns
// every accented character into mojibake. Only the two that actually show up
// in the wild are offered; anyone hand-rolling a CSV almost certainly saves
// it as UTF-8 already.
const ENCODINGS = [
  { value: "utf-8", label: "UTF-8" },
  { value: "iso-8859-1", label: "ISO-8859-1 / Windows-1252 (bancos PT)" },
] as const;

type AmountMode = "signed" | "debit-credit";

function toIsoDate(raw: string, format: DateFormat): string | null {
  const trimmed = raw.trim();
  if (format === "AAAA-MM-DD") {
    const m = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
  }
  const separator = format === "DD/MM/AAAA" ? "/" : "-";
  const parts = trimmed.split(separator);
  if (parts.length !== 3) return null;
  const [day, month, year] = parts;
  if (!day || !month || !year || year.length !== 4) return null;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

export function ImportarCsv({ accounts }: { accounts: Account[] }) {
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [fileName, setFileName] = useState("");
  const [encoding, setEncoding] = useState<(typeof ENCODINGS)[number]["value"]>("utf-8");
  const [skipRows, setSkipRows] = useState(0);
  const [hasHeaderRow, setHasHeaderRow] = useState(true);
  const [dateCol, setDateCol] = useState(0);
  const [descCol, setDescCol] = useState(1);
  const [amountMode, setAmountMode] = useState<AmountMode>("signed");
  const [amountCol, setAmountCol] = useState(2);
  const [debitCol, setDebitCol] = useState(3);
  const [creditCol, setCreditCol] = useState(4);
  const [balanceCol, setBalanceCol] = useState<number | null>(null);
  const [dateFormat, setDateFormat] = useState<DateFormat>("DD/MM/AAAA");
  const [invertSign, setInvertSign] = useState(false);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setStatus(null);
    setError(null);
    setSkipRows(0);
    setRawFile(file);
  }

  // Re-parses whenever the file, encoding, or leading-row count changes —
  // bank exports (CGD's "Consultar saldos e movimentos" and similar) ship a
  // handful of metadata lines (account number, date range) before the real
  // header row, which need to be dropped from the raw text *before* Papa
  // sees it, not filtered out of the parsed rows after — otherwise Papa's
  // delimiter sniffing samples the mismatched preamble lines and misdetects
  // the separator entirely.
  useEffect(() => {
    if (!rawFile) return;
    const reader = new FileReader();
    reader.onload = () => {
      const buffer = reader.result as ArrayBuffer;
      const text = new TextDecoder(encoding).decode(buffer);
      const lines = text.split(/\r\n|\n/).slice(skipRows).join("\n");
      const parsed = Papa.parse<string[]>(lines, { skipEmptyLines: true });
      setRawRows(parsed.data);
    };
    reader.readAsArrayBuffer(rawFile);
  }, [rawFile, encoding, skipRows]);

  const dataRows = hasHeaderRow ? rawRows.slice(1) : rawRows;
  const preview = dataRows.slice(0, 5);
  const columnCount = rawRows[0]?.length ?? 0;
  const columnOptions = Array.from({ length: columnCount }, (_, i) => i);

  async function handleImport() {
    setError(null);
    setStatus(null);

    const rows: ParsedImportRow[] = [];
    for (const cols of dataRows) {
      const isoDate = toIsoDate(cols[dateCol] ?? "", dateFormat);
      const description = (cols[descCol] ?? "").trim();
      if (!isoDate) continue;

      let amountCents: number;
      if (amountMode === "signed") {
        const amountRaw = (cols[amountCol] ?? "").trim();
        if (!amountRaw) continue;
        try {
          amountCents = parseAmountToCents(amountRaw);
        } catch {
          continue;
        }
        if (invertSign) amountCents = -amountCents;
      } else {
        // Split debit/credit columns — common in PT bank exports. Exactly
        // one of the two is populated per row; whichever it is decides sign.
        const debitRaw = (cols[debitCol] ?? "").trim();
        const creditRaw = (cols[creditCol] ?? "").trim();
        if (!debitRaw && !creditRaw) continue;
        try {
          amountCents = debitRaw ? -parseAmountToCents(debitRaw) : parseAmountToCents(creditRaw);
        } catch {
          continue;
        }
      }

      let balanceCents: number | undefined;
      if (balanceCol !== null) {
        const balanceRaw = (cols[balanceCol] ?? "").trim();
        if (balanceRaw) {
          try {
            balanceCents = parseAmountToCents(balanceRaw);
          } catch {
            // A row with an unparsable balance shouldn't block the whole
            // import — the transaction itself is still valid, it just
            // won't contribute to the balance reconciliation.
          }
        }
      }

      rows.push({ date: isoDate, description, amountCents, balanceCents });
    }

    if (rows.length === 0) {
      setError("Nenhuma linha válida encontrada com o mapeamento atual.");
      return;
    }

    setIsImporting(true);
    const result = await runServerAction(importTransactions, accountId, fileName, rows);
    if (result.error) {
      setError(result.error);
    } else if (result.data) {
      const duplicates = result.data.total - result.data.imported;
      setStatus(
        `Importadas ${result.data.imported} de ${result.data.total} transações.` +
          (duplicates > 0 ? ` ${duplicates} já existiam e foram ignoradas.` : "") +
          (result.data.balanceReconciled ? " Saldo da conta corrigido com base no extrato." : ""),
      );
      setRawFile(null);
      setRawRows([]);
    }
    setIsImporting(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="csv-file">Ficheiro CSV</Label>
        <input
          id="csv-file"
          type="file"
          accept=".csv,text/csv,.tsv,text/tab-separated-values"
          onChange={handleFile}
          className="text-sm text-muted-foreground file:mr-3 file:rounded-md file:border file:border-input file:bg-transparent file:px-3 file:py-1.5 file:text-sm file:font-medium"
        />
      </div>

      {rawFile && (
        <>
          <div className="flex flex-wrap gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Codificação do ficheiro</Label>
              <Select value={encoding} onValueChange={(v) => setEncoding(v as typeof encoding)}>
                <SelectTrigger className="w-64">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ENCODINGS.map((enc) => (
                    <SelectItem key={enc.value} value={enc.value}>
                      {enc.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Se os acentos aparecerem trocados na pré-visualização, mude aqui.
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="skip-rows">Ignorar as primeiras linhas</Label>
              <Input
                id="skip-rows"
                type="number"
                min={0}
                value={skipRows}
                onChange={(e) => setSkipRows(Math.max(0, Number(e.target.value) || 0))}
                className="w-24"
              />
              <p className="text-xs text-muted-foreground">
                Para extratos com cabeçalho de conta/período antes da tabela.
              </p>
            </div>
          </div>

          {rawRows.length > 0 && (
            <>
              <div className="flex flex-wrap gap-6">
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <Checkbox checked={hasHeaderRow} onCheckedChange={(v) => setHasHeaderRow(v === true)} />
                  A primeira linha é cabeçalho
                </label>
                {amountMode === "signed" && (
                  <label className="flex items-center gap-2 text-sm text-foreground">
                    <Checkbox checked={invertSign} onCheckedChange={(v) => setInvertSign(v === true)} />
                    Inverter sinal (despesas aparecem como positivas)
                  </label>
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label>Conta</Label>
                  <Select value={accountId} onValueChange={setAccountId}>
                    <SelectTrigger className="w-44">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {accounts.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Coluna da data</Label>
                  <Select value={String(dateCol)} onValueChange={(v) => setDateCol(Number(v))}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {columnOptions.map((i) => (
                        <SelectItem key={i} value={String(i)}>
                          Coluna {i + 1}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Formato da data</Label>
                  <Select value={dateFormat} onValueChange={(v) => setDateFormat(v as DateFormat)}>
                    <SelectTrigger className="w-36">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DATE_FORMATS.map((f) => (
                        <SelectItem key={f} value={f}>
                          {f}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Coluna da descrição</Label>
                  <Select value={String(descCol)} onValueChange={(v) => setDescCol(Number(v))}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {columnOptions.map((i) => (
                        <SelectItem key={i} value={String(i)}>
                          Coluna {i + 1}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Formato do valor</Label>
                  <Select value={amountMode} onValueChange={(v) => setAmountMode(v as AmountMode)}>
                    <SelectTrigger className="w-52">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="signed">Uma coluna (valor com sinal)</SelectItem>
                      <SelectItem value="debit-credit">Duas colunas (débito / crédito)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {amountMode === "signed" ? (
                  <div className="flex flex-col gap-1.5">
                    <Label>Coluna do valor</Label>
                    <Select value={String(amountCol)} onValueChange={(v) => setAmountCol(Number(v))}>
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {columnOptions.map((i) => (
                          <SelectItem key={i} value={String(i)}>
                            Coluna {i + 1}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <Label>Coluna de débito</Label>
                      <Select value={String(debitCol)} onValueChange={(v) => setDebitCol(Number(v))}>
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {columnOptions.map((i) => (
                            <SelectItem key={i} value={String(i)}>
                              Coluna {i + 1}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label>Coluna de crédito</Label>
                      <Select value={String(creditCol)} onValueChange={(v) => setCreditCol(Number(v))}>
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {columnOptions.map((i) => (
                            <SelectItem key={i} value={String(i)}>
                              Coluna {i + 1}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}

                <div className="flex flex-col gap-1.5">
                  <Label>Coluna do saldo (opcional)</Label>
                  <Select
                    value={balanceCol === null ? "__none__" : String(balanceCol)}
                    onValueChange={(v) => setBalanceCol(v === "__none__" ? null : Number(v))}
                  >
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Nenhuma</SelectItem>
                      {columnOptions.map((i) => (
                        <SelectItem key={i} value={String(i)}>
                          Coluna {i + 1}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Se o extrato tiver um saldo por linha, use-o para corrigir o saldo da conta.
                  </p>
                </div>
              </div>
            </>
          )}

          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  {columnOptions.map((i) => (
                    <TableHead key={i}>Coluna {i + 1}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.map((row, i) => (
                  <TableRow key={i}>
                    {row.map((cell, j) => (
                      <TableCell key={j} className="text-muted-foreground">
                        {cell}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {error && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
          )}
          {status && (
            <p className="rounded-md bg-success/10 px-3 py-2 text-sm text-success">{status}</p>
          )}

          <Button type="button" onClick={handleImport} disabled={isImporting || !accountId} className="self-start">
            {isImporting ? "A importar..." : "Importar"}
          </Button>
        </>
      )}
    </div>
  );
}
