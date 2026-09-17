// Mirrors src/lib/month.ts's resolveMonth/shiftMonthParam on the web app —
// same "YYYY-MM" param convention, same numeric year/month construction
// (never a UTC-round-tripped date string, per that file's own gotcha note).

const PT_MONTHS_FULL = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

const PT_MONTHS_SHORT = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

export type ResolvedMonth = {
  key: string; // "YYYY-MM"
  year: number;
  monthIndex: number;
  label: string;
  shortLabel: string;
  prevParam: string;
  nextParam: string;
  isCurrent: boolean;
};

export function resolveMonth(param?: string): ResolvedMonth {
  const now = new Date();
  const valid = param && /^\d{4}-\d{2}$/.test(param);
  const year = valid ? Number(param!.slice(0, 4)) : now.getFullYear();
  const monthIndex = valid ? Number(param!.slice(5, 7)) - 1 : now.getMonth();

  const pad = (n: number) => String(n).padStart(2, "0");
  const prevDate = new Date(year, monthIndex - 1, 1);
  const nextDate = new Date(year, monthIndex + 1, 1);
  const isCurrent = year === now.getFullYear() && monthIndex === now.getMonth();

  return {
    key: `${year}-${pad(monthIndex + 1)}`,
    year,
    monthIndex,
    label: `${PT_MONTHS_FULL[monthIndex]} de ${year}`,
    shortLabel: `${PT_MONTHS_SHORT[monthIndex]}/${String(year).slice(2)}`,
    prevParam: `${prevDate.getFullYear()}-${pad(prevDate.getMonth() + 1)}`,
    nextParam: `${nextDate.getFullYear()}-${pad(nextDate.getMonth() + 1)}`,
    isCurrent,
  };
}

export function shiftMonthParam(param: string | undefined, deltaMonths: number): string {
  const base = resolveMonth(param);
  const shifted = new Date(base.year, base.monthIndex + deltaMonths, 1);
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, "0")}`;
}
