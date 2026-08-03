// Pure data-shaping helpers for the dashboard. No I/O — takes the raw
// transaction rows fetched by the page and buckets/aggregates them.

const PT_MONTHS = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

export type Tx = {
  account_id: string;
  amount_cents: number;
  date: string; // ISO yyyy-mm-dd
  categoryName: string | null;
};

export type SplitAwareTx = {
  category_id: string | null;
  amount_cents: number;
  transaction_splits?: { category_id: string; amount_cents: number }[] | null;
};

// Splits take priority over the transaction's own category_id — a split
// transaction's total counts toward each of its split categories instead.
// Shared by the dashboard and orçamentos pages so both agree on what "spend
// by category" means once a transaction has been split.
export function spendByCategoryId(rows: SplitAwareTx[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const tx of rows) {
    if (tx.amount_cents >= 0) continue;
    if (tx.transaction_splits?.length) {
      for (const split of tx.transaction_splits) {
        totals.set(split.category_id, (totals.get(split.category_id) ?? 0) + -split.amount_cents);
      }
    } else if (tx.category_id) {
      totals.set(tx.category_id, (totals.get(tx.category_id) ?? 0) + -tx.amount_cents);
    }
  }
  return totals;
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(key: string): string {
  const [, month] = key.split("-");
  return PT_MONTHS[Number(month) - 1];
}

// Ascending list of the last n month keys, ending at the current month.
export function lastNMonthKeys(n: number, now = new Date()): string[] {
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(monthKey(d));
  }
  return keys;
}

export function balancesByAccount(transactions: Tx[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const tx of transactions) {
    map.set(tx.account_id, (map.get(tx.account_id) ?? 0) + tx.amount_cents);
  }
  return map;
}

export type MonthlyFlow = { key: string; label: string; income: number; expenses: number };

// Income/expense totals per month, for the given month keys (ascending).
export function monthlyIncomeExpense(transactions: Tx[], monthKeys: string[]): MonthlyFlow[] {
  const income = new Map<string, number>();
  const expenses = new Map<string, number>();
  for (const tx of transactions) {
    const key = tx.date.slice(0, 7);
    if (tx.amount_cents >= 0) {
      income.set(key, (income.get(key) ?? 0) + tx.amount_cents);
    } else {
      expenses.set(key, (expenses.get(key) ?? 0) + -tx.amount_cents);
    }
  }
  return monthKeys.map((key) => ({
    key,
    label: monthLabel(key),
    income: income.get(key) ?? 0,
    expenses: expenses.get(key) ?? 0,
  }));
}

export type BalancePoint = { key: string; label: string; value: number };

// Cumulative net balance at the end of each month in monthKeys (ascending).
// Uses every transaction up to and including that month, so the first point
// already reflects all history before the visible window.
export function balanceTrend(transactions: Tx[], monthKeys: string[]): BalancePoint[] {
  const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
  const lastKey = monthKeys[monthKeys.length - 1];
  const endExclusive = new Date(
    Number(lastKey.slice(0, 4)),
    Number(lastKey.slice(5, 7)),
    1,
  );

  let running = 0;
  let cursor = 0;
  const points: BalancePoint[] = [];
  for (const key of monthKeys) {
    const boundary = new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 1);
    const cutoff = boundary < endExclusive ? boundary : endExclusive;
    const cutoffIso = cutoff.toISOString().slice(0, 10);
    while (cursor < sorted.length && sorted[cursor].date < cutoffIso) {
      running += sorted[cursor].amount_cents;
      cursor++;
    }
    points.push({ key, label: monthLabel(key), value: running });
  }
  return points;
}

export type CategoryTotal = { label: string; value: number };

// Expense totals by category for the given transactions, descending, with
// everything past `topN` folded into "Outras" so the chart never grows an
// unbounded number of series.
export function categoryTotals(transactions: Tx[], topN = 8): CategoryTotal[] {
  const totals = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.amount_cents >= 0) continue;
    const label = tx.categoryName ?? "Sem categoria";
    totals.set(label, (totals.get(label) ?? 0) + -tx.amount_cents);
  }
  const sorted = [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label, value }));

  if (sorted.length <= topN) return sorted;
  const head = sorted.slice(0, topN);
  const tailSum = sorted.slice(topN).reduce((sum, row) => sum + row.value, 0);
  return [...head, { label: "Outras", value: tailSum }];
}

export type CategoryTrendMonth = { key: string; label: string; values: Record<string, number> };
export type CategoryTrend = { categories: string[]; months: CategoryTrendMonth[] };

// Stacked monthly expense trend, capped at the top `topN` categories (by
// total spend over the window) plus an "Outras" bucket for the rest.
export function categoryMonthlyTrend(
  transactions: Tx[],
  monthKeys: string[],
  topN = 4,
): CategoryTrend {
  const monthSet = new Set(monthKeys);
  const overallTotals = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.amount_cents >= 0) continue;
    const key = tx.date.slice(0, 7);
    if (!monthSet.has(key)) continue;
    const label = tx.categoryName ?? "Sem categoria";
    overallTotals.set(label, (overallTotals.get(label) ?? 0) + -tx.amount_cents);
  }
  const topCategories = [...overallTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([label]) => label);
  const topSet = new Set(topCategories);
  const hasOther = overallTotals.size > topCategories.length;
  const categories = hasOther ? [...topCategories, "Outras"] : topCategories;

  const byMonth = new Map<string, Record<string, number>>();
  for (const key of monthKeys) byMonth.set(key, {});
  for (const tx of transactions) {
    if (tx.amount_cents >= 0) continue;
    const key = tx.date.slice(0, 7);
    if (!monthSet.has(key)) continue;
    const rawLabel = tx.categoryName ?? "Sem categoria";
    const label = topSet.has(rawLabel) ? rawLabel : "Outras";
    const bucket = byMonth.get(key)!;
    bucket[label] = (bucket[label] ?? 0) + -tx.amount_cents;
  }

  const months = monthKeys.map((key) => ({
    key,
    label: monthLabel(key),
    values: byMonth.get(key) ?? {},
  }));

  return { categories, months };
}

export type RecurringTx = {
  date: string;
  amount_cents: number;
  description: string | null;
  categoryName: string | null;
};

export type RecurringCandidate = {
  key: string;
  description: string;
  categoryName: string | null;
  averageAmountCents: number;
  occurrences: number;
  lastDate: string;
};

// Groups expenses by a normalized description (strip digits/punctuation, so
// "CONTINENTE LX 4521" and "Continente Lx 8830" collapse to the same key)
// within the same account-less pool. A group that shows up in at least
// `minOccurrences` distinct months is treated as a recurring expense —
// purely computed from history, no separate table to keep in sync.
function normalizeDescription(desc: string): string {
  return desc
    .toLowerCase()
    .replace(/[0-9]+/g, "")
    .replace(/[^\p{L}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectRecurring(
  transactions: RecurringTx[],
  monthKeys: string[],
  minOccurrences = 3,
): RecurringCandidate[] {
  const monthSet = new Set(monthKeys);

  type Group = {
    amounts: number[];
    months: Set<string>;
    lastDate: string;
    lastDescription: string;
    categoryName: string | null;
  };
  const groups = new Map<string, Group>();

  for (const tx of transactions) {
    if (tx.amount_cents >= 0) continue;
    const monthKey = tx.date.slice(0, 7);
    if (!monthSet.has(monthKey)) continue;
    const desc = (tx.description ?? "").trim();
    if (!desc) continue;
    const key = normalizeDescription(desc);
    if (!key) continue;

    const group = groups.get(key) ?? {
      amounts: [],
      months: new Set<string>(),
      lastDate: tx.date,
      lastDescription: desc,
      categoryName: tx.categoryName,
    };
    group.amounts.push(-tx.amount_cents);
    group.months.add(monthKey);
    if (tx.date >= group.lastDate) {
      group.lastDate = tx.date;
      group.lastDescription = desc;
    }
    group.categoryName ??= tx.categoryName;
    groups.set(key, group);
  }

  const candidates: RecurringCandidate[] = [];
  for (const [key, group] of groups) {
    if (group.months.size < minOccurrences) continue;
    const avg = Math.round(group.amounts.reduce((sum, v) => sum + v, 0) / group.amounts.length);
    candidates.push({
      key,
      description: group.lastDescription,
      categoryName: group.categoryName,
      averageAmountCents: -avg,
      occurrences: group.months.size,
      lastDate: group.lastDate,
    });
  }

  return candidates.sort((a, b) => a.averageAmountCents - b.averageAmountCents);
}
