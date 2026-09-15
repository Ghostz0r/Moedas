import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { resolveMonth, shiftMonthParam } from "@/lib/month";
import {
  spendByCategoryId,
  detectRecurring,
  forecastMonthEndCents,
  lastNMonthKeys,
  type RecurringTx,
} from "@/lib/analytics";
import * as budgetsService from "@/server/services/budgets";
import { PlaneamentoTabs } from "./PlaneamentoTabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const REFERENCE_MONTHS = 3;

export default async function PlaneamentoPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; vista?: string }>;
}) {
  const { mes, vista } = await searchParams;
  const current = await requireHousehold();
  const supabase = await createClient();
  const month = resolveMonth(mes);
  const previousMonth = resolveMonth(month.prevParam);
  const nextMonth = resolveMonth(month.nextParam);
  const next2Month = resolveMonth(nextMonth.nextParam);

  const initialTab = vista === "planear" || vista === "acompanhar" ? vista : month.isCurrent ? "acompanhar" : "planear";

  // Reference figures use the last REFERENCE_MONTHS *fully elapsed* months
  // (strictly before the current real month) — including a partial
  // in-progress month here would skew both averages low and mislead the
  // planning tools (auto-distribute, "Média" quick-action).
  const nowMonth = resolveMonth();
  const referenceStartMonth = resolveMonth(shiftMonthParam(undefined, -REFERENCE_MONTHS));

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
    { data: committedTx },
    { data: previousExpenseTx },
    { data: recentTx },
  ] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, sort_order")
      .eq("household_id", current.householdId)
      .eq("type", "expense")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    // Fallback only used when the household hasn't configured
    // "Receita esperada" (see /definicoes/receita-esperada) — cheap enough
    // to fetch unconditionally rather than branching the query list.
    supabase
      .from("categories")
      .select("id")
      .eq("household_id", current.householdId)
      .eq("type", "income")
      .eq("name", "Salário"),
    budgetsService.listBudgetsForMonths({ supabase, householdId: current.householdId }, timelineMonthKeys),
    supabase
      .from("transactions")
      .select("category_id, amount_cents, transaction_splits(category_id, amount_cents)")
      .eq("household_id", current.householdId)
      .gte("date", referenceStartMonth.start)
      .lt("date", nowMonth.start),
    // "Comprometido" (Planear) / "Gasto" (Acompanhar) — actual spend so far
    // in the browsed month, per category, split-aware.
    supabase
      .from("transactions")
      .select("category_id, amount_cents, transaction_splits(category_id, amount_cents)")
      .eq("household_id", current.householdId)
      .lt("amount_cents", 0)
      .gte("date", month.start)
      .lt("date", month.end),
    // Previous month's spend, for rollover-carry math (unspent budget that
    // carries forward) — same shape as the committed-tx query above.
    supabase
      .from("transactions")
      .select("category_id, amount_cents, transaction_splits(category_id, amount_cents)")
      .eq("household_id", current.householdId)
      .lt("amount_cents", 0)
      .gte("date", previousMonth.start)
      .lt("date", month.start),
    // Recurring-expense detection (Acompanhar), last 6 months.
    supabase
      .from("transactions")
      .select("date, amount_cents, description, categories(name)")
      .eq("household_id", current.householdId)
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
  const incomeCategoryIds = current.incomeCategoryId
    ? new Set([current.incomeCategoryId])
    : new Set((fallbackIncomeCategories ?? []).map((c) => c.id));
  const referenceIncomeTotal = (referenceTx ?? [])
    .filter((tx) => tx.amount_cents > 0 && tx.category_id !== null && incomeCategoryIds.has(tx.category_id))
    .reduce((sum, tx) => sum + tx.amount_cents, 0);
  const referenceIncomeAverage = Math.round(referenceIncomeTotal / REFERENCE_MONTHS);

  const committedTotals = spendByCategoryId(committedTx ?? []);
  const committedExpenseTotals: Record<string, number> = {};
  for (const [categoryId, total] of committedTotals) {
    committedExpenseTotals[categoryId] = total;
  }

  const timeline = timelineMonths.map((m) => {
    const rows = budgetsForMonths.filter((b) => b.month === m.key);
    return {
      param: m.key.slice(0, 7),
      shortLabel: m.shortLabel,
      isCurrent: m.isCurrent,
      totalCents: rows.length > 0 ? rows.reduce((sum, b) => sum + b.amountCents, 0) : null,
    };
  });

  // --- Acompanhar tab ---------------------------------------------------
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

  const trackingRows = budgetsForMonths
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

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1>Planeamento</h1>
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="ghost" size="icon" aria-label="Mês anterior">
            <Link href={`/planeamento?mes=${month.prevParam}`}>
              <ChevronLeft />
            </Link>
          </Button>
          <div>
            <p className="text-xl font-semibold text-foreground capitalize">{month.label}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              Planeamento mensal
              {month.isCurrent && (
                <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                  Mês atual
                </Badge>
              )}
            </p>
          </div>
          <Button asChild variant="ghost" size="icon" aria-label="Mês seguinte">
            <Link href={`/planeamento?mes=${month.nextParam}`}>
              <ChevronRight />
            </Link>
          </Button>
          {!month.isCurrent && (
            <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs">
              <Link href="/planeamento">Voltar ao mês atual</Link>
            </Button>
          )}
        </div>
      </div>

      {categories?.length ? (
        <PlaneamentoTabs
          initialTab={initialTab}
          planningProps={{
            month: month.key,
            previousMonth: previousMonth.key,
            categories: categories.map((c) => ({ id: c.id, name: c.name })),
            existingBudgets: budgetsForMonths,
            referenceExpenseAverages,
            referenceIncomeAverage,
            committedExpenseTotals,
            isCurrentMonth: month.isCurrent,
            timeline,
          }}
          trackingProps={{
            month: month.key,
            isCurrentMonth: month.isCurrent,
            rows: trackingRows,
            recurring,
          }}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          Ainda não tem categorias de despesa configuradas para poder planear.
        </p>
      )}
    </div>
  );
}
