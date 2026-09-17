import "server-only";
import { resolveMonth, shiftMonthParam } from "@/lib/month";
import {
  spendByCategoryId,
  detectRecurring,
  forecastMonthEndCents,
  lastNMonthKeys,
  type RecurringTx,
  type RecurringCandidate,
} from "@/lib/analytics";
import * as budgetsService from "@/server/services/budgets";
import type { ServiceContext } from "@/server/services/transactions";

const REFERENCE_MONTHS = 3;

export type PlanningTimelineMonth = {
  param: string;
  shortLabel: string;
  isCurrent: boolean;
  totalCents: number | null;
};

export type PlanningTrackingRow = {
  categoryId: string;
  categoryName: string;
  amountPlannedCents: number;
  rollover: boolean;
  spentCents: number;
  carryCents: number;
  forecastCents: number | null;
};

export type PlanningData = {
  month: string;
  previousMonth: string;
  isCurrentMonth: boolean;
  categories: { id: string; name: string }[];
  existingBudgets: { categoryId: string; month: string; amountCents: number; rollover: boolean }[];
  referenceExpenseAverages: Record<string, number>;
  expectedIncomeCents: number;
  previousExpectedIncomeCents: number;
  committedExpenseTotals: Record<string, number>;
  timeline: PlanningTimelineMonth[];
  tracking: PlanningTrackingRow[];
  recurring: RecurringCandidate[];
};

// The single source of truth for everything Planeamento shows — both web's
// Planear/Acompanhar tabs and the mobile app's equivalent screens call this
// instead of each recomputing income/rollover/forecast/recurring logic
// independently, which is exactly how web and mobile's income figures drifted
// apart before this function existed.
export async function getPlanningData(
  ctx: ServiceContext,
  input: { monthParam?: string; incomeCategoryId: string | null },
): Promise<PlanningData> {
  const { supabase, householdId } = ctx;
  const month = resolveMonth(input.monthParam);
  const previousMonth = resolveMonth(month.prevParam);
  const nextMonth = resolveMonth(month.nextParam);
  const next2Month = resolveMonth(nextMonth.nextParam);

  // Reference figures use the last REFERENCE_MONTHS *fully elapsed* months
  // (strictly before the current real month) — including a partial
  // in-progress month here would skew both averages low and mislead the
  // planning tools (auto-distribute, "Média" quick-action). Expense-history
  // only — income isn't averaged, see below.
  const nowMonth = resolveMonth();
  const referenceStartMonth = resolveMonth(shiftMonthParam(undefined, -REFERENCE_MONTHS));

  // Income window for "Receita esperada": salary is paid on the last
  // business day of the *previous* month, so a browsed month's expected
  // income is whatever landed in the single calendar month before it — not
  // an average. Wide enough to cover a 12-month backward scan (see
  // resolveExpectedIncome below) starting from the month before
  // `previousMonth` (the deepest scan this ever needs, for the
  // previous-month comparison section).
  const incomeLookbackMonth = resolveMonth(shiftMonthParam(month.prevParam, -12));

  // Timeline strip spans previous/current/next/+2 months — one extra query
  // widened to that whole window, reusing the same listBudgetsForMonths
  // helper (already accepts an arbitrary month-key array). It also already
  // covers everything the Acompanhar tab needs for rollover carry (the
  // previous month's planned amounts), so no separate query for that.
  const timelineMonths = [previousMonth, month, nextMonth, next2Month];
  const timelineMonthKeys = timelineMonths.map((m) => m.key);

  const [
    { data: categories },
    { data: fallbackIncomeCategories },
    budgetsForMonths,
    { data: referenceTx },
    { data: incomeTx },
    { data: committedTx },
    { data: previousExpenseTx },
    { data: recentTx },
  ] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, sort_order")
      .eq("household_id", householdId)
      .eq("type", "expense")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    // Fallback only used when the household hasn't configured "Receita
    // esperada" — cheap enough to fetch unconditionally rather than
    // branching the query list.
    supabase
      .from("categories")
      .select("id")
      .eq("household_id", householdId)
      .eq("type", "income")
      .eq("name", "Salário"),
    budgetsService.listBudgetsForMonths({ supabase, householdId }, timelineMonthKeys),
    supabase
      .from("transactions")
      .select("category_id, amount_cents, transaction_splits(category_id, amount_cents)")
      .eq("household_id", householdId)
      .gte("date", referenceStartMonth.start)
      .lt("date", nowMonth.start),
    // Income-only, wide window — grouped by calendar month below to find
    // whichever month actually funds the browsed month (and previousMonth,
    // for the comparison section). Not split-aware: income transactions
    // aren't split across categories in this app.
    supabase
      .from("transactions")
      .select("category_id, amount_cents, date")
      .eq("household_id", householdId)
      .gt("amount_cents", 0)
      .gte("date", incomeLookbackMonth.start)
      .lt("date", month.start),
    // "Comprometido" (Planear) / "Gasto" (Acompanhar) — actual spend so far
    // in the browsed month, per category, split-aware.
    supabase
      .from("transactions")
      .select("category_id, amount_cents, transaction_splits(category_id, amount_cents)")
      .eq("household_id", householdId)
      .lt("amount_cents", 0)
      .gte("date", month.start)
      .lt("date", month.end),
    // Previous month's spend, for rollover-carry math (unspent budget that
    // carries forward) — same shape as the committed-tx query above.
    supabase
      .from("transactions")
      .select("category_id, amount_cents, transaction_splits(category_id, amount_cents)")
      .eq("household_id", householdId)
      .lt("amount_cents", 0)
      .gte("date", previousMonth.start)
      .lt("date", month.start),
    // Recurring-expense detection, last 6 months.
    supabase
      .from("transactions")
      .select("date, amount_cents, description, categories(name)")
      .eq("household_id", householdId)
      .gte("date", lastNMonthKeys(6)[0] + "-01"),
  ]);

  const expenseRows = (referenceTx ?? []).filter((tx) => tx.amount_cents < 0);
  const referenceExpenseTotals = spendByCategoryId(expenseRows);
  const referenceExpenseAverages: Record<string, number> = {};
  for (const [categoryId, total] of referenceExpenseTotals) {
    referenceExpenseAverages[categoryId] = Math.round(total / REFERENCE_MONTHS);
  }

  // Expected income is anchored to a single category — not every
  // income-type category — since a plain "amount_cents > 0" sum (or every
  // income-type category) also picks up uncategorized internal/peer
  // transfers and one-off "Outros Rendimentos" entries, which would inflate
  // "Receita esperada" and, with it, "Por atribuir". Which category is
  // configurable per household (/definicoes/receita-esperada); unset falls
  // back to whichever category is literally named "Salário", the original
  // default.
  const incomeCategoryIds = input.incomeCategoryId
    ? new Set([input.incomeCategoryId])
    : new Set((fallbackIncomeCategories ?? []).map((c) => c.id));

  // Salary lands on the last business day of the *previous* month — so a
  // browsed month's expected income is whatever that category earned in
  // the single calendar month before it, not a trailing average. Sums
  // (doesn't pick "the latest one") so a month with both a regular payment
  // and a 13th/14th-month bonus (common in Portugal, twice a year) counts
  // both — that's genuinely more usable income that month.
  const incomeTotalsByMonth = new Map<string, number>();
  for (const tx of incomeTx ?? []) {
    if (tx.category_id === null || !incomeCategoryIds.has(tx.category_id)) continue;
    const key = tx.date.slice(0, 7);
    incomeTotalsByMonth.set(key, (incomeTotalsByMonth.get(key) ?? 0) + tx.amount_cents);
  }

  // Walks backward one calendar month at a time from `startParam` (already
  // the month immediately before whichever month we're resolving income
  // for) until a month with a matching payment is found — handles both an
  // in-progress/future funding month (nothing posted yet) and any gap in
  // history by falling back to the most recent known income instead of 0.
  function resolveExpectedIncome(startParam: string): number {
    let cursor = startParam;
    for (let i = 0; i < 12; i++) {
      const total = incomeTotalsByMonth.get(cursor);
      if (total) return total;
      cursor = shiftMonthParam(cursor, -1);
    }
    return 0;
  }

  const expectedIncomeCents = resolveExpectedIncome(month.prevParam);
  const previousExpectedIncomeCents = resolveExpectedIncome(previousMonth.prevParam);

  const committedTotals = spendByCategoryId(committedTx ?? []);
  const committedExpenseTotals: Record<string, number> = {};
  for (const [categoryId, total] of committedTotals) {
    committedExpenseTotals[categoryId] = total;
  }

  const timeline: PlanningTimelineMonth[] = timelineMonths.map((m) => {
    const rows = budgetsForMonths.filter((b) => b.month === m.key);
    return {
      param: m.key.slice(0, 7),
      shortLabel: m.shortLabel,
      isCurrent: m.isCurrent,
      totalCents: rows.length > 0 ? rows.reduce((sum, b) => sum + b.amountCents, 0) : null,
    };
  });

  const categoryNamesById = new Map((categories ?? []).map((c) => [c.id, c.name]));
  const previousBudgetByCategory = new Map(
    budgetsForMonths.filter((b) => b.month === previousMonth.key).map((b) => [b.categoryId, b.amountCents]),
  );
  const previousSpentByCategory = spendByCategoryId(previousExpenseTx ?? []);

  // Rollover carries only positive leftover (underspend) forward — not a
  // deficit, to avoid one bad month silently eating into every category.
  function rolloverCarry(categoryId: string): number {
    const plannedLastMonth = previousBudgetByCategory.get(categoryId) ?? 0;
    const spentLastMonth = previousSpentByCategory.get(categoryId) ?? 0;
    return Math.max(0, plannedLastMonth - spentLastMonth);
  }

  const now = new Date();
  const daysElapsedInMonth = month.isCurrent ? now.getDate() : 0;
  const daysInMonth = new Date(month.year, month.monthIndex + 1, 0).getDate();

  const tracking: PlanningTrackingRow[] = budgetsForMonths
    .filter((b) => b.month === month.key)
    .map((b) => {
      const spentCents = committedExpenseTotals[b.categoryId] ?? 0;
      const carryCents = b.rollover ? rolloverCarry(b.categoryId) : 0;
      const forecastCents = month.isCurrent ? forecastMonthEndCents(spentCents, daysElapsedInMonth, daysInMonth) : null;
      return {
        categoryId: b.categoryId,
        categoryName: categoryNamesById.get(b.categoryId) ?? "—",
        amountPlannedCents: b.amountCents,
        rollover: b.rollover,
        spentCents,
        carryCents,
        forecastCents,
      };
    });

  const recurringTx: RecurringTx[] = (recentTx ?? []).map((tx) => ({
    date: tx.date,
    amount_cents: tx.amount_cents,
    description: tx.description,
    categoryName: (tx.categories as unknown as { name: string } | null)?.name ?? null,
  }));
  const recurring = detectRecurring(recurringTx, lastNMonthKeys(6));

  return {
    month: month.key,
    previousMonth: previousMonth.key,
    isCurrentMonth: month.isCurrent,
    categories: (categories ?? []).map((c) => ({ id: c.id, name: c.name })),
    existingBudgets: budgetsForMonths,
    referenceExpenseAverages,
    expectedIncomeCents,
    previousExpectedIncomeCents,
    committedExpenseTotals,
    timeline,
    tracking,
    recurring,
  };
}
