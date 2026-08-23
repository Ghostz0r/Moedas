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

  // Reference figures use the last REFERENCE_MONTHS *fully elapsed* months
  // (strictly before the current real month) — including a partial
  // in-progress month here would skew both averages low and mislead the
  // planning tools (auto-distribute, "Média" quick-action).
  const nowMonth = resolveMonth();
  const referenceStartMonth = resolveMonth(shiftMonthParam(undefined, -REFERENCE_MONTHS));

  const [{ data: categories }, budgetsForMonths, { data: referenceTx }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, sort_order")
      .eq("household_id", current.householdId)
      .eq("type", "expense")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    // Both the current month (to prefill the grid) and the previous one (to
    // power the "Copiar mês anterior" tool) — one query, same helper.
    budgetsService.listBudgetsForMonths({ supabase, householdId: current.householdId }, [
      month.key,
      previousMonth.key,
    ]),
    supabase
      .from("transactions")
      .select("category_id, amount_cents, transaction_splits(category_id, amount_cents)")
      .eq("household_id", current.householdId)
      .gte("date", referenceStartMonth.start)
      .lt("date", nowMonth.start),
  ]);

  const expenseRows = (referenceTx ?? []).filter((tx) => tx.amount_cents < 0);
  const referenceExpenseTotals = spendByCategoryId(expenseRows);
  const referenceExpenseAverages: Record<string, number> = {};
  for (const [categoryId, total] of referenceExpenseTotals) {
    referenceExpenseAverages[categoryId] = Math.round(total / REFERENCE_MONTHS);
  }

  const referenceIncomeTotal = (referenceTx ?? [])
    .filter((tx) => tx.amount_cents > 0)
    .reduce((sum, tx) => sum + tx.amount_cents, 0);
  const referenceIncomeAverage = Math.round(referenceIncomeTotal / REFERENCE_MONTHS);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <h1 className="self-start">Planeamento</h1>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon-sm" aria-label="Mês anterior">
            <Link href={`/planeamento?mes=${month.prevParam}`}>
              <ChevronLeft />
            </Link>
          </Button>
          <div className="min-w-36">
            <p className="text-lg font-semibold text-foreground capitalize">{month.label}</p>
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              Planeamento mensal
              {month.isCurrent && (
                <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                  Mês atual
                </Badge>
              )}
            </p>
          </div>
          <Button asChild variant="ghost" size="icon-sm" aria-label="Mês seguinte">
            <Link href={`/planeamento?mes=${month.nextParam}`}>
              <ChevronRight />
            </Link>
          </Button>
        </div>
        {!month.isCurrent && (
          <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs">
            <Link href="/planeamento">Voltar ao mês atual</Link>
          </Button>
        )}
      </div>

      {categories?.length ? (
        <PlanningPanel
          month={month.key}
          previousMonth={previousMonth.key}
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
          existingBudgets={budgetsForMonths}
          referenceExpenseAverages={referenceExpenseAverages}
          referenceIncomeAverage={referenceIncomeAverage}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          Ainda não tem categorias de despesa configuradas para poder planear.
        </p>
      )}
    </div>
  );
}
