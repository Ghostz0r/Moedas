const currencyFormatter = new Intl.NumberFormat("pt-PT", {
  style: "currency",
  currency: "EUR",
});

const dateFormatter = new Intl.DateTimeFormat("pt-PT", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function formatAmountCents(amountCents: number): string {
  return currencyFormatter.format(amountCents / 100);
}

const compactCurrencyFormatter = new Intl.NumberFormat("pt-PT", {
  style: "currency",
  currency: "EUR",
  notation: "compact",
  maximumFractionDigits: 1,
});

// For axis ticks / dense labels: "€1,2 mil" -> "€1,2 mil" stays too long for
// PT-PT compact notation, so this trims to a short "1,2K"-style form instead.
export function formatCompactAmountCents(amountCents: number): string {
  return compactCurrencyFormatter.format(amountCents / 100);
}

export function formatDate(isoDate: string): string {
  return dateFormatter.format(new Date(isoDate));
}

// PT-PT input convention: "." for thousands, "," for decimals (e.g. "1.234,56").
export function parseAmountToCents(raw: string): number {
  const cleaned = raw.trim().replace(/\./g, "").replace(",", ".");
  const value = Number.parseFloat(cleaned);
  if (Number.isNaN(value)) {
    throw new Error("Valor inválido.");
  }
  return Math.round(value * 100);
}
