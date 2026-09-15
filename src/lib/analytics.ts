// Pure data-shaping helpers for the dashboard. No I/O — takes the raw
// transaction rows fetched by the page and buckets/aggregates them.

import { formatAmountCents } from "./format";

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

// `openingBalances` seeds each account's running total before any
// transactions are added — see the accounts.opening_balance_cents
// migration for why a pure transaction sum isn't a trustworthy balance on
// its own (Enable Banking sync / CSV imports are routinely partial
// history, not an account's full lifetime).
export function balancesByAccount(
  transactions: Tx[],
  openingBalances?: Map<string, number>,
): Map<string, number> {
  const map = new Map<string, number>(openingBalances ?? []);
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
export function balanceTrend(
  transactions: Tx[],
  monthKeys: string[],
  startingBalanceCents = 0,
): BalancePoint[] {
  const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
  const lastKey = monthKeys[monthKeys.length - 1];
  const endExclusive = new Date(
    Number(lastKey.slice(0, 4)),
    Number(lastKey.slice(5, 7)),
    1,
  );

  let running = startingBalanceCents;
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

// Linear end-of-month spend forecast: extrapolates spent-so-far at the
// current daily pace across the rest of the month. Shared by the dashboard
// budget-risk insight and the Orçamentos page's per-category forecast.
export function forecastMonthEndCents(spentCents: number, daysElapsedInMonth: number, daysInMonth: number): number {
  if (daysElapsedInMonth <= 0) return spentCents;
  return (spentCents / daysElapsedInMonth) * daysInMonth;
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

// Same sort-desc + fold-past-topN-into-"Outras" shape as categoryTotals(),
// but for callers that already have pre-aggregated { label, value } pairs
// (e.g. Planeamento's planned/spent-by-category maps) instead of raw
// transactions — those aren't split-aware in the same way categoryTotals()
// assumes, so they shouldn't route through it.
export function foldCategoryTotals(items: CategoryTotal[], topN = 8): CategoryTotal[] {
  const sorted = [...items].sort((a, b) => b.value - a.value);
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
  lastAmountCents: number;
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
    lastAmountCents: number;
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
      lastAmountCents: -tx.amount_cents,
      categoryName: tx.categoryName,
    };
    group.amounts.push(-tx.amount_cents);
    group.months.add(monthKey);
    if (tx.date >= group.lastDate) {
      group.lastDate = tx.date;
      group.lastDescription = desc;
      group.lastAmountCents = -tx.amount_cents;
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
      lastAmountCents: group.lastAmountCents,
      occurrences: group.months.size,
      lastDate: group.lastDate,
    });
  }

  return candidates.sort((a, b) => a.averageAmountCents - b.averageAmountCents);
}

export type Insight = {
  id: string;
  tone: "positive" | "negative" | "neutral";
  icon:
    | "trend-down"
    | "trend-up"
    | "goal"
    | "subscription"
    | "bill"
    | "piggy-bank"
    | "alert"
    | "receipt"
    | "wallet-warning";
  text: string;
  // € magnitude of the underlying change/amount — used to rank insights by
  // how much they actually matter, not just by a fixed type priority.
  magnitudeCents: number;
};

export type Goal = {
  name: string;
  currentAmountCents: number;
  targetAmountCents: number;
  targetDate: string | null;
};

export type InsightExpense = {
  date: string;
  amount_cents: number; // negative for expenses
  description: string | null;
  categoryName: string | null;
};

export type BudgetStatus = {
  categoryName: string;
  spentCents: number;
  budgetCents: number;
};

export type AccountBalance = {
  name: string;
  balanceCents: number;
};

// Every insight here is derived straight from data already on the
// dashboard (category totals, recurring detection, goals, budgets, account
// balances) — nothing new is tracked to produce these, only surfaced.
// Each insight carries a magnitudeCents so the final selection can rank by
// actual € impact instead of a fixed type-priority order.
export function generateInsights(input: {
  categoryThisMonth: CategoryTotal[];
  categoryLastMonth: CategoryTotal[];
  netThisMonth: number;
  netLastMonth: number;
  goals: Goal[];
  recurring: RecurringCandidate[];
  billsDueWithin7Days: number;
  billsDueAmountCents: number;
  expensesThisMonth: InsightExpense[];
  expensesBaseline: InsightExpense[];
  budgets: BudgetStatus[];
  daysElapsedInMonth: number;
  daysInMonth: number;
  accountBalances: AccountBalance[];
}): Insight[] {
  const insights: Insight[] = [];

  if (input.billsDueWithin7Days > 0) {
    insights.push({
      id: "bills-due",
      tone: "neutral",
      icon: "bill",
      text:
        input.billsDueWithin7Days === 1
          ? "Tem 1 conta a vencer esta semana."
          : `Tem ${input.billsDueWithin7Days} contas a vencer esta semana.`,
      magnitudeCents: input.billsDueAmountCents,
    });
  }

  // Subscription/recurring price increase — most recent charge notably
  // above its own historical average.
  const priceIncrease = input.recurring
    .filter((r) => r.lastAmountCents > r.averageAmountCents * 1.1 + 100)
    .sort((a, b) => b.lastAmountCents - b.averageAmountCents - (a.lastAmountCents - a.averageAmountCents))[0];
  if (priceIncrease) {
    const delta = priceIncrease.lastAmountCents - priceIncrease.averageAmountCents;
    insights.push({
      id: "price-increase",
      tone: "negative",
      icon: "subscription",
      text: `O valor de "${priceIncrease.description}" aumentou de ${formatAmountCents(priceIncrease.averageAmountCents)} para ${formatAmountCents(priceIncrease.lastAmountCents)}.`,
      magnitudeCents: delta,
    });
  }

  // Biggest category swing month-over-month, ignoring small categories
  // (under €20 last month) so a €3→€6 blip doesn't read as "+100%".
  const lastMonthByName = new Map(input.categoryLastMonth.map((c) => [c.label, c.value]));
  let biggestSwing: { label: string; pct: number; deltaCents: number } | null = null;
  for (const c of input.categoryThisMonth) {
    const previous = lastMonthByName.get(c.label) ?? 0;
    if (previous < 2000) continue;
    const pct = ((c.value - previous) / previous) * 100;
    if (!biggestSwing || Math.abs(pct) > Math.abs(biggestSwing.pct)) {
      biggestSwing = { label: c.label, pct, deltaCents: Math.abs(c.value - previous) };
    }
  }
  if (biggestSwing && Math.abs(biggestSwing.pct) >= 10) {
    const down = biggestSwing.pct < 0;
    insights.push({
      id: "category-swing",
      tone: down ? "positive" : "negative",
      icon: down ? "trend-down" : "trend-up",
      text: `Gastou ${Math.round(Math.abs(biggestSwing.pct))}% ${down ? "menos" : "mais"} em ${biggestSwing.label} este mês.`,
      magnitudeCents: biggestSwing.deltaCents,
    });
  }

  // Net savings improvement vs last month — only the good-news direction.
  const savingsDelta = input.netThisMonth - input.netLastMonth;
  if (savingsDelta > 1000 && input.netLastMonth !== 0) {
    insights.push({
      id: "savings-delta",
      tone: "positive",
      icon: "piggy-bank",
      text: `Poupou mais ${formatAmountCents(savingsDelta)} do que no mês passado.`,
      magnitudeCents: savingsDelta,
    });
  }

  // Savings goal on (or ahead of) the pace its target date implies.
  const today = new Date();
  for (const goal of input.goals) {
    if (!goal.targetDate || goal.targetAmountCents <= 0) continue;
    if (goal.currentAmountCents >= goal.targetAmountCents) continue;
    const target = new Date(goal.targetDate);
    if (target <= today) continue;
    const created = new Date(today.getFullYear(), today.getMonth() - 6, today.getDate()); // best-effort horizon
    const totalSpan = target.getTime() - created.getTime();
    const elapsed = today.getTime() - created.getTime();
    const expectedRatio = totalSpan > 0 ? Math.min(1, Math.max(0, elapsed / totalSpan)) : 0;
    const actualRatio = goal.currentAmountCents / goal.targetAmountCents;
    if (actualRatio >= expectedRatio) {
      insights.push({
        id: "goal-on-track",
        tone: "positive",
        icon: "goal",
        text: `Está no bom caminho para atingir o objetivo "${goal.name}".`,
        // Non-monetary by nature — a modest fixed weight keeps it from
        // either dominating or being crowded out entirely by € insights.
        magnitudeCents: 3000,
      });
      break;
    }
  }

  // Largest single purchase this month, worth calling out on its own once
  // it's material (>= €50) — separate from "unusual" below, which flags a
  // transaction that's abnormal for its category even if not the biggest.
  const monthExpensesOnly = input.expensesThisMonth.filter((t) => t.amount_cents < 0);
  if (monthExpensesOnly.length > 0) {
    const largest = monthExpensesOnly.reduce((max, t) => (t.amount_cents < max.amount_cents ? t : max));
    const amountAbs = -largest.amount_cents;
    if (amountAbs >= 5000) {
      insights.push({
        id: "largest-purchase",
        tone: "neutral",
        icon: "receipt",
        text: `A maior despesa este mês foi ${largest.description?.trim() || largest.categoryName || "uma compra"} — ${formatAmountCents(amountAbs)}.`,
        magnitudeCents: amountAbs,
      });
    }
  }

  // Unusual transaction: notably larger than its own category's typical
  // transaction size, based on a trailing baseline (categories need at
  // least 3 prior transactions to have a meaningful average, avoiding a
  // false "anomaly" on a category seen for the first time).
  const baselineByCategory = new Map<string, number[]>();
  for (const t of input.expensesBaseline) {
    if (t.amount_cents >= 0) continue;
    const key = t.categoryName ?? "Sem categoria";
    const list = baselineByCategory.get(key) ?? [];
    list.push(-t.amount_cents);
    baselineByCategory.set(key, list);
  }
  let mostUnusual: { tx: InsightExpense; avg: number; ratio: number } | null = null;
  for (const t of monthExpensesOnly) {
    const key = t.categoryName ?? "Sem categoria";
    const history = baselineByCategory.get(key);
    if (!history || history.length < 3) continue;
    const avg = history.reduce((sum, v) => sum + v, 0) / history.length;
    if (avg <= 0) continue;
    const amountAbs = -t.amount_cents;
    if (amountAbs < 2000) continue;
    const ratio = amountAbs / avg;
    if (ratio >= 3 && (!mostUnusual || ratio > mostUnusual.ratio)) {
      mostUnusual = { tx: t, avg, ratio };
    }
  }
  if (mostUnusual) {
    const amountAbs = -mostUnusual.tx.amount_cents;
    insights.push({
      id: "unusual-transaction",
      tone: "negative",
      icon: "alert",
      text: `${mostUnusual.tx.description?.trim() || mostUnusual.tx.categoryName || "Uma despesa"} (${formatAmountCents(amountAbs)}) é invulgar para ${mostUnusual.tx.categoryName ?? "esta categoria"} — a média é ${formatAmountCents(mostUnusual.avg)}.`,
      magnitudeCents: amountAbs - mostUnusual.avg,
    });
  }

  // Budget-risk forecast: linear pace (spent-so-far / days-elapsed × days-
  // in-month) projected past the budget even though today's actual spend
  // isn't over yet — the whole point is to warn before it happens.
  let worstBudgetRisk: { categoryName: string; overageCents: number } | null = null;
  for (const b of input.budgets) {
    if (b.budgetCents <= 0 || b.spentCents >= b.budgetCents) continue;
    const forecastCents = forecastMonthEndCents(b.spentCents, input.daysElapsedInMonth, input.daysInMonth);
    const overageCents = forecastCents - b.budgetCents;
    if (overageCents > 0 && (!worstBudgetRisk || overageCents > worstBudgetRisk.overageCents)) {
      worstBudgetRisk = { categoryName: b.categoryName, overageCents };
    }
  }
  if (worstBudgetRisk) {
    insights.push({
      id: "budget-risk",
      tone: "negative",
      icon: "trend-up",
      text: `Ao ritmo atual, vai exceder o orçamento de ${worstBudgetRisk.categoryName} em cerca de ${formatAmountCents(worstBudgetRisk.overageCents)}.`,
      magnitudeCents: worstBudgetRisk.overageCents,
    });
  }

  // Account balance warning — negative balances are a real problem and
  // always rank near the top; a low-but-positive balance is a softer,
  // lower-magnitude nudge.
  const worstAccount = [...input.accountBalances].sort((a, b) => a.balanceCents - b.balanceCents)[0];
  if (worstAccount && worstAccount.balanceCents < 2000) {
    const negative = worstAccount.balanceCents < 0;
    insights.push({
      id: "low-balance",
      tone: negative ? "negative" : "neutral",
      icon: "wallet-warning",
      text: negative
        ? `A conta "${worstAccount.name}" está com saldo negativo (${formatAmountCents(worstAccount.balanceCents)}).`
        : `A conta "${worstAccount.name}" está com saldo baixo (${formatAmountCents(worstAccount.balanceCents)}).`,
      magnitudeCents: negative ? Math.abs(worstAccount.balanceCents) + 100000 : 2000 - worstAccount.balanceCents,
    });
  }

  return insights.sort((a, b) => b.magnitudeCents - a.magnitudeCents).slice(0, 6);
}
