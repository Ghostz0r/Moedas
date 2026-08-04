// Shared "which month is the user browsing" resolver — used by any page
// with a `?mes=YYYY-MM` navigator (Orçamentos, Dashboard).

const PT_MONTHS_FULL = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export type ResolvedMonth = {
  key: string; // "YYYY-MM-DD", first of month — matches the `budgets.month` column
  start: string; // same as key, named for readability at call sites
  end: string; // "YYYY-MM-DD", first of the *next* month (exclusive upper bound)
  year: number;
  monthIndex: number; // 0-based
  label: string; // "agosto de 2026"
  prevParam: string; // "YYYY-MM", for the ?mes= link
  nextParam: string;
  isCurrent: boolean;
};

// `param` is a "YYYY-MM" query string (e.g. `?mes=2026-07`); falls back to
// the current month when absent or malformed.
//
// Deliberately builds every date string from the numeric year/monthIndex
// directly, never via `Date#toISOString()` or `Date#toLocaleDateString()`
// on a date-only value — those interpret a date-only ISO string as UTC
// midnight but *format* in the server's local timezone, which silently
// shifts the displayed month backward by up to a day whenever the server
// isn't running in UTC (bit the Orçamentos page before this was shared).
export function resolveMonth(param?: string): ResolvedMonth {
  const now = new Date();
  const valid = param && /^\d{4}-\d{2}$/.test(param);
  const year = valid ? Number(param!.slice(0, 4)) : now.getFullYear();
  const monthIndex = valid ? Number(param!.slice(5, 7)) - 1 : now.getMonth();

  const pad = (n: number) => String(n).padStart(2, "0");
  const ymd = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

  // Constructing a Date from an out-of-range month (e.g. monthIndex -1)
  // normalizes it correctly (December of the previous year) — safe here
  // because only the numeric getFullYear()/getMonth() are ever read back,
  // never a UTC-shifted string form.
  const prevDate = new Date(year, monthIndex - 1, 1);
  const nextDate = new Date(year, monthIndex + 1, 1);

  const isCurrent = year === now.getFullYear() && monthIndex === now.getMonth();

  return {
    key: ymd(year, monthIndex, 1),
    start: ymd(year, monthIndex, 1),
    end: ymd(nextDate.getFullYear(), nextDate.getMonth(), 1),
    year,
    monthIndex,
    label: `${PT_MONTHS_FULL[monthIndex]} de ${year}`,
    prevParam: `${prevDate.getFullYear()}-${pad(prevDate.getMonth() + 1)}`,
    nextParam: `${nextDate.getFullYear()}-${pad(nextDate.getMonth() + 1)}`,
    isCurrent,
  };
}
