import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { resolveMonth, resolveMonthRange, shiftMonthParam } from "@/lib/month";
import { spendByCategoryId } from "@/lib/analytics";
import * as budgetsService from "@/server/services/budgets";
import { PlanningGrid } from "./PlanningGrid";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const WINDOW_SIZE = 6;
const REFERENCE_MONTHS = 3;

export default async function PlaneamentoPage({
  searchParams,
}: {
  searchParams: Promise<{ inicio?: string }>;
}) {
  const { inicio } = await searchParams;
  const current = await requireHousehold();
  const supabase = await createClient();

  const months = resolveMonthRange(inicio, WINDOW_SIZE);
  const monthKeys = months.map((m) => m.key);
  const isCurrentWindow = months[0].isCurrent;
  const prevWindowParam = shiftMonthParam(inicio, -WINDOW_SIZE);
  const nextWindowParam = shiftMonthParam(inicio, WINDOW_SIZE);

  // Reference figures use the last REFERENCE_MONTHS *fully elapsed* months
  // (strictly before the current month) — including a partial current
  // month here would skew the average low and mislead the planning grid.
  const nowMonth = resolveMonth();
  const referenceStartMonth = resolveMonth(shiftMonthParam(undefined, -REFERENCE_MONTHS));

  const [{ data: categories }, budgetsForWindow, { data: referenceExpenses }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name")
      .eq("household_id", current.householdId)
      .eq("type", "expense")
      .order("name"),
    budgetsService.listBudgetsForMonths({ supabase, householdId: current.householdId }, monthKeys),
    supabase
      .from("transactions")
      .select("category_id, amount_cents, transaction_splits(category_id, amount_cents)")
      .eq("household_id", current.householdId)
      .lt("amount_cents", 0)
      .gte("date", referenceStartMonth.start)
      .lt("date", nowMonth.start),
  ]);

  const referenceTotals = spendByCategoryId(referenceExpenses ?? []);
  const referenceAverages: Record<string, number> = {};
  for (const [categoryId, total] of referenceTotals) {
    referenceAverages[categoryId] = Math.round(total / REFERENCE_MONTHS);
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Planeamento</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Defina orçamentos por categoria para vários meses de uma vez
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button asChild variant="outline" size="sm">
            <Link href={`/planeamento?inicio=${prevWindowParam}`}>← Meses anteriores</Link>
          </Button>
          {!isCurrentWindow && (
            <Button asChild variant="ghost" size="sm">
              <Link href="/planeamento">Mês atual</Link>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link href={`/planeamento?inicio=${nextWindowParam}`}>Meses seguintes →</Link>
          </Button>
        </div>
      </div>

      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Orçamento por categoria e mês</CardTitle>
          <p className="text-xs text-muted-foreground">
            A coluna &quot;Média&quot; mostra a despesa real média dos últimos {REFERENCE_MONTHS} meses, só como
            referência.
          </p>
        </CardHeader>
        <CardContent>
          {categories?.length ? (
            <PlanningGrid
              months={months.map((m) => ({ key: m.key, shortLabel: m.shortLabel, isCurrent: m.isCurrent }))}
              categories={categories}
              existingBudgets={budgetsForWindow}
              referenceAverages={referenceAverages}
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
