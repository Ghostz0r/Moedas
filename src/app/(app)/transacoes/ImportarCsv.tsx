"use client";

import { useState } from "react";
import Papa from "papaparse";
import { importTransactions, type ParsedImportRow } from "@/lib/actions/import";
import { parseAmountToCents } from "@/lib/format";
import { Button } from "@/components/ui/button";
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
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [fileName, setFileName] = useState("");
  const [hasHeaderRow, setHasHeaderRow] = useState(true);
  const [dateCol, setDateCol] = useState(0);
  const [descCol, setDescCol] = useState(1);
  const [amountCol, setAmountCol] = useState(2);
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

    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const parsed = Papa.parse<string[]>(text, { skipEmptyLines: true });
      setRawRows(parsed.data);
    };
    reader.readAsText(file);
  }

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
      const amountRaw = (cols[amountCol] ?? "").trim();
      if (!isoDate || !amountRaw) continue;

      let amountCents: number;
      try {
        amountCents = parseAmountToCents(amountRaw);
      } catch {
        continue;
      }
      if (invertSign) amountCents = -amountCents;

      rows.push({ date: isoDate, description, amountCents });
    }

    if (rows.length === 0) {
      setError("Nenhuma linha válida encontrada com o mapeamento atual.");
      return;
    }

    setIsImporting(true);
    try {
      const result = await importTransactions(accountId, fileName, rows);
      const duplicates = result.total - result.imported;
      setStatus(
        `Importadas ${result.imported} de ${result.total} transações.` +
          (duplicates > 0 ? ` ${duplicates} já existiam e foram ignoradas.` : ""),
      );
      setRawRows([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao importar.");
    } finally {
      setIsImporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="csv-file">Ficheiro CSV</Label>
        <input
          id="csv-file"
          type="file"
          accept=".csv,text/csv"
          onChange={handleFile}
          className="text-sm text-muted-foreground file:mr-3 file:rounded-md file:border file:border-input file:bg-transparent file:px-3 file:py-1.5 file:text-sm file:font-medium"
        />
      </div>

      {rawRows.length > 0 && (
        <>
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm text-foreground">
              <Checkbox checked={hasHeaderRow} onCheckedChange={(v) => setHasHeaderRow(v === true)} />
              A primeira linha é cabeçalho
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <Checkbox checked={invertSign} onCheckedChange={(v) => setInvertSign(v === true)} />
              Inverter sinal (despesas aparecem como positivas)
            </label>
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
          </div>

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
            <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{status}</p>
          )}

          <Button type="button" onClick={handleImport} disabled={isImporting || !accountId} className="self-start">
            {isImporting ? "A importar..." : "Importar"}
          </Button>
        </>
      )}
    </div>
  );
}
