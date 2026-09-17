const currencyFormatter = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" });
const dateFormatter = new Intl.DateTimeFormat("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" });

export function formatAmountCents(amountCents: number): string {
  return currencyFormatter.format(amountCents / 100);
}

export function formatDate(isoDate: string): string {
  return dateFormatter.format(new Date(isoDate));
}

// Mirrors src/lib/format.ts's parseAmountToCents/toAmountString on the web
// app — PT-PT comma-decimal parsing, needed client-side here (unlike the
// single-field EditBudgetModal, which just forwards a raw string to the
// server) because Planeamento's bulk tools compute derived totals locally
// before anything is saved.
export function parseAmountToCents(raw: string): number {
  const cleaned = raw.trim().replace(/\./g, "").replace(",", ".");
  const value = Number.parseFloat(cleaned);
  if (Number.isNaN(value)) {
    throw new Error("Valor inválido.");
  }
  return Math.round(value * 100);
}

export function toAmountString(cents: number): string {
  return cents > 0 ? (cents / 100).toFixed(2).replace(".", ",") : "";
}

export function toCentsOrZero(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === "") return 0;
  try {
    const cents = parseAmountToCents(trimmed);
    return cents > 0 ? cents : 0;
  } catch {
    return 0;
  }
}
