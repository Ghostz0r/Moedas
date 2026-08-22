import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { resolveMonth, shiftMonthParam } from "@/lib/month";
import { spendByCategoryId } from "@/lib/analytics";
import * as budgetsService from "@/server/services/budgets";
import { PlanningPanel } from "./PlanningPanel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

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

  // Reference figures use the last REFERENCE_MONTHS *fully elapsed* months
  // (strictly before the current real month) — including a partial
  // in-progress month here would skew both averages low and mislead the
  // planning tools (auto-distribute, "Média" quick-action).
  const nowMonth = resolveMonth();
  const referenceStartMonth = resolveMonth(shiftMonthParam(undefined, -REFERENCE_MONTHS));

  const [{ data: categories }, budgetsForMonth, { data: referenceTx }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, sort_order")
      .eq("household_id", current.householdId)
      .eq("type", "expense")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    budgetsService.listBudgetsForMonths({ supabase, householdId: current.householdId }, [month.key]),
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
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Planeamento</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {month.label.charAt(0).toUpperCase() + month.label.slice(1)}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button asChild variant="outline" size="sm">
            <Link href={`/planeamento?mes=${month.prevParam}`}>← Anterior</Link>
          </Button>
          {!month.isCurrent && (
            <Button asChild variant="ghost" size="sm">
              <Link href="/planeamento">Mês atual</Link>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link href={`/planeamento?mes=${month.nextParam}`}>Seguinte →</Link>
          </Button>
        </div>
      </div>

      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Painel de planeamento</CardTitle>
          <p className="text-xs text-muted-foreground">
            Baseado na despesa e receita reais médias dos últimos {REFERENCE_MONTHS} meses, só como referência.
          </p>
        </CardHeader>
        <CardContent>
          {categories?.length ? (
            <PlanningPanel
              month={month.key}
              categories={categories.map((c) => ({ id: c.id, name: c.name }))}
              existingBudgets={budgetsForMonth}
              referenceExpenseAverages={referenceExpenseAverages}
              referenceIncomeAverage={referenceIncomeAverage}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Ainda não tem categorias de despesa configuradas para poder planear.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
