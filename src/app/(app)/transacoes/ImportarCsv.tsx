"use client";

import { useState } from "react";
import Papa from "papaparse";
import { importTransactions, type ParsedImportRow } from "@/lib/actions/import";
import { parseAmountToCents } from "@/lib/format";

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
      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium text-zinc-700">
          Ficheiro CSV
        </label>
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={handleFile}
          className="text-sm"
        />
      </div>

      {rawRows.length > 0 && (
        <>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={hasHeaderRow}
                onChange={(e) => setHasHeaderRow(e.target.checked)}
              />
              A primeira linha é cabeçalho
            </label>
            <label className="flex items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={invertSign}
                onChange={(e) => setInvertSign(e.target.checked)}
              />
              Inverter sinal (despesas aparecem como positivas)
            </label>
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="flex flex-col gap-1 text-sm text-zinc-700">
              Conta
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="rounded-md border border-zinc-300 px-2 py-1"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-sm text-zinc-700">
              Coluna da data
              <select
                value={dateCol}
                onChange={(e) => setDateCol(Number(e.target.value))}
                className="rounded-md border border-zinc-300 px-2 py-1"
              >
                {Array.from({ length: columnCount }).map((_, i) => (
                  <option key={i} value={i}>
                    Coluna {i + 1}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-sm text-zinc-700">
              Formato da data
              <select
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value as DateFormat)}
                className="rounded-md border border-zinc-300 px-2 py-1"
              >
                {DATE_FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-sm text-zinc-700">
              Coluna da descrição
              <select
                value={descCol}
                onChange={(e) => setDescCol(Number(e.target.value))}
                className="rounded-md border border-zinc-300 px-2 py-1"
              >
                {Array.from({ length: columnCount }).map((_, i) => (
                  <option key={i} value={i}>
                    Coluna {i + 1}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-sm text-zinc-700">
              Coluna do valor
              <select
                value={amountCol}
                onChange={(e) => setAmountCol(Number(e.target.value))}
                className="rounded-md border border-zinc-300 px-2 py-1"
              >
                {Array.from({ length: columnCount }).map((_, i) => (
                  <option key={i} value={i}>
                    Coluna {i + 1}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="overflow-x-auto rounded-md border border-zinc-200">
            <table className="min-w-full text-xs">
              <thead className="bg-zinc-50 text-zinc-500">
                <tr>
                  {Array.from({ length: columnCount }).map((_, i) => (
                    <th key={i} className="px-3 py-2 text-left font-medium">
                      Coluna {i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {preview.map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td key={j} className="px-3 py-2 text-zinc-700">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {error && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          {status && (
            <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
              {status}
            </p>
          )}

          <button
            type="button"
            onClick={handleImport}
            disabled={isImporting || !accountId}
            className="self-start rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {isImporting ? "A importar..." : "Importar"}
          </button>
        </>
      )}
    </div>
  );
}
