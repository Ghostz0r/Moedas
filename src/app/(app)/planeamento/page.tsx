import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { resolveMonth, shiftMonthParam } from "@/lib/month";
import { spendByCategoryId } from "@/lib/analytics";
import * as budgetsService from "@/server/services/budgets";
import { PlanningPanel } from "./PlanningPanel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const REFERENCE_MONTHS = 3;

export default async function PlaneamentoPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const { mes } = await searchParams;
  const current = await requireHousehold();
  const supabase = await createClient();
  const month = resolveMonth(mes);
  const previousMonth = resolveMonth(month.prevParam);
  const nextMonth = resolveMonth(month.nextParam);
  const next2Month = resolveMonth(nextMonth.nextParam);

  // Reference figures use the last REFERENCE_MONTHS *fully elapsed* months
  // (strictly before the current real month) — including a partial
  // in-progress month here would skew both averages low and mislead the
  // planning tools (auto-distribute, "Média" quick-action).
  const nowMonth = resolveMonth();
  const referenceStartMonth = resolveMonth(shiftMonthParam(undefined, -REFERENCE_MONTHS));

  // Timeline strip spans previous/current/next/+2 months — one extra query
  // widened to that whole window, reusing the same listBudgetsForMonths
  // helper (already accepts an arbitrary month-key array).
  const timelineMonths = [previousMonth, month, nextMonth, next2Month];
  const timelineMonthKeys = timelineMonths.map((m) => m.key);

  const [{ data: categories }, { data: incomeCategories }, budgetsForMonths, { data: referenceTx }, { data: committedTx }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, sort_order")
      .eq("household_id", current.householdId)
      .eq("type", "expense")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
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
    // "Comprometido" — actual spend so far in the browsed month, per
    // category (same split-aware aggregation Orçamentos already uses).
    supabase
      .from("transactions")
      .select("category_id, amount_cents, transaction_splits(category_id, amount_cents)")
      .eq("household_id", current.householdId)
      .lt("amount_cents", 0)
      .gte("date", month.start)
      .lt("date", month.end),
  ]);

  const expenseRows = (referenceTx ?? []).filter((tx) => tx.amount_cents < 0);
  const referenceExpenseTotals = spendByCategoryId(expenseRows);
  const referenceExpenseAverages: Record<string, number> = {};
  for (const [categoryId, total] of referenceExpenseTotals) {
    referenceExpenseAverages[categoryId] = Math.round(total / REFERENCE_MONTHS);
  }

  // Expected income is anchored to the "Salário" category specifically —
  // not every income-type category — since that's the one recurring,
  // predictable source worth planning against. A plain "amount_cents > 0"
  // sum (or even every income-type category) also picks up uncategorized
  // internal/peer transfers and one-off "Outros Rendimentos" entries, which
  // would inflate "Receita esperada" and, with it, "Por atribuir".
  const incomeCategoryIds = new Set((incomeCategories ?? []).map((c) => c.id));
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
        <PlanningPanel
          month={month.key}
          previousMonth={previousMonth.key}
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
          existingBudgets={budgetsForMonths}
          referenceExpenseAverages={referenceExpenseAverages}
          referenceIncomeAverage={referenceIncomeAverage}
          committedExpenseTotals={committedExpenseTotals}
          isCurrentMonth={month.isCurrent}
          timeline={timeline}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          Ainda não tem categorias de despesa configuradas para poder planear.
        </p>
      )}
    </div>
  );
}
