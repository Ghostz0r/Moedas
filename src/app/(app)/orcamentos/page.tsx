import Link from "next/link";
import { PiggyBank } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { deleteBudget, copyPreviousMonthBudgets } from "@/lib/actions/budgets";
import {
  detectRecurring,
  forecastMonthEndCents,
  lastNMonthKeys,
  spendByCategoryId,
  type RecurringTx,
} from "@/lib/analytics";
import { resolveMonth } from "@/lib/month";
import { formatAmountCents, formatDate } from "@/lib/format";
import { SetBudgetForm } from "./SetBudgetForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import { CategoryIcon } from "@/lib/categoryIcons";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function OrcamentosPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const { mes } = await searchParams;
  const current = await requireHousehold();
  const supabase = await createClient();
  const month = resolveMonth(mes);

  const previousMonthKey = resolveMonth(month.prevParam).key;

  const [
    { data: categories },
    { data: budgets },
    { data: monthExpenses },
    { data: recentTx },
    { data: previousBudgets },
    { data: previousExpenses },
  ] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name")
      .eq("household_id", current.householdId)
      .eq("type", "expense")
      .order("name"),
    supabase
      .from("budgets")
      .select("id, category_id, amount_planned_cents, rollover")
      .eq("household_id", current.householdId)
      .eq("month", month.key),
    supabase
      .from("transactions")
      .select("category_id, amount_cents, transaction_splits(category_id, amount_cents)")
      .eq("household_id", current.householdId)
      .lt("amount_cents", 0)
      .gte("date", month.start)
      .lt("date", month.end),
    supabase
      .from("transactions")
      .select("date, amount_cents, description, categories(name)")
      .eq("household_id", current.householdId)
      .gte("date", lastNMonthKeys(6)[0] + "-01"),
    supabase
      .from("budgets")
      .select("category_id, amount_planned_cents")
      .eq("household_id", current.householdId)
      .eq("month", previousMonthKey),
    supabase
      .from("transactions")
      .select("category_id, amount_cents, transaction_splits(category_id, amount_cents)")
      .eq("household_id", current.householdId)
      .lt("amount_cents", 0)
      .gte("date", previousMonthKey)
      .lt("date", month.start),
  ]);

  const spentByCategory = spendByCategoryId(monthExpenses ?? []);
  const previousSpentByCategory = spendByCategoryId(previousExpenses ?? []);
  const previousBudgetByCategory = new Map(previousBudgets?.map((b) => [b.category_id, b.amount_planned_cents]) ?? []);

  // Rollover carries only positive leftover (underspend) forward — not a
  // deficit, to avoid one bad month silently eating into every category.
  function rolloverCarry(categoryId: string): number {
    const plannedLastMonth = previousBudgetByCategory.get(categoryId) ?? 0;
    const spentLastMonth = previousSpentByCategory.get(categoryId) ?? 0;
    return Math.max(0, plannedLastMonth - spentLastMonth);
  }

  const budgetByCategory = new Map(budgets?.map((b) => [b.category_id, b]) ?? []);
  const budgetedCategoryIds = new Set(budgetByCategory.keys());
  const availableCategories = categories?.filter((c) => !budgetedCategoryIds.has(c.id)) ?? [];

  // Forecast only means something for the month actually in progress — a
  // past month is already final, a future one has no spend yet.
  const now = new Date();
  const daysElapsedInMonth = month.isCurrent ? now.getDate() : 0;
  const daysInMonth = new Date(month.year, month.monthIndex + 1, 0).getDate();

  const recurringTx: RecurringTx[] = (recentTx ?? []).map((tx) => ({
    date: tx.date,
    amount_cents: tx.amount_cents,
    description: tx.description,
    categoryName: (tx.categories as unknown as { name: string } | null)?.name ?? null,
  }));
  const recurring = detectRecurring(recurringTx, lastNMonthKeys(6));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Orçamentos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {month.label.charAt(0).toUpperCase() + month.label.slice(1)}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button asChild variant="outline" size="sm">
            <Link href={`/orcamentos?mes=${month.prevParam}`}>← Anterior</Link>
          </Button>
          {!month.isCurrent && (
            <Button asChild variant="ghost" size="sm">
              <Link href="/orcamentos">Mês atual</Link>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link href={`/orcamentos?mes=${month.nextParam}`}>Seguinte →</Link>
          </Button>
        </div>
      </div>

      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Orçamento por categoria</CardTitle>
        </CardHeader>
        <CardContent>
          {budgets?.length ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Categoria</TableHead>
                    <TableHead>Orçamento</TableHead>
                    <TableHead>Gasto</TableHead>
                    <TableHead>Progresso</TableHead>
                    {month.isCurrent && <TableHead>Previsão</TableHead>}
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {budgets.map((budget) => {
                    const category = categories?.find((c) => c.id === budget.category_id);
                    const spent = spentByCategory.get(budget.category_id) ?? 0;
                    const carry = budget.rollover ? rolloverCarry(budget.category_id) : 0;
                    const effectiveBudget = budget.amount_planned_cents + carry;
                    const ratio = effectiveBudget > 0 ? spent / effectiveBudget : 0;
                    const barColor = ratio > 1 ? "bg-destructive" : ratio > 0.8 ? "bg-warning" : "bg-success";
                    const forecast = month.isCurrent
                      ? forecastMonthEndCents(spent, daysElapsedInMonth, daysInMonth)
                      : null;
                    // Only worth flagging when it's genuinely new information —
                    // already over budget is shown by the progress bar/ratio itself.
                    const atRisk = forecast !== null && ratio <= 1 && forecast > effectiveBudget;
                    return (
                      <TableRow key={budget.id}>
                        <TableCell className="font-medium text-foreground">
                          <span className="flex items-center gap-2">
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                              <CategoryIcon name={category?.name} className="size-3.5" />
                            </span>
                            {category?.name ?? "—"}
                          </span>
                        </TableCell>
                        <TableCell>
                          {formatAmountCents(effectiveBudget)}
                          {carry > 0 && (
                            <span className="ml-1 text-xs text-success">
                              (+{formatAmountCents(carry)} transportado)
                            </span>
                          )}
                        </TableCell>
                        <TableCell className={ratio > 1 ? "text-destructive" : "text-foreground"}>
                          {formatAmountCents(spent)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <Progress value={ratio * 100} className="w-32" indicatorClassName={barColor} />
                            <span className="w-9 text-xs tabular-nums text-muted-foreground">
                              {Math.round(ratio * 100)}%
                            </span>
                          </div>
                        </TableCell>
                        {month.isCurrent && (
                          <TableCell>
                            {forecast !== null ? (
                              <span className="flex items-center gap-1.5">
                                <span className={atRisk ? "text-warning" : "text-muted-foreground"}>
                                  {formatAmountCents(forecast)}
                                </span>
                                {atRisk && <Badge variant="warning">Risco de exceder</Badge>}
                              </span>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                        )}
                        <TableCell>
                          <ConfirmDeleteDialog
                            action={deleteBudget}
                            fields={{ budgetId: budget.id }}
                            title="Eliminar orçamento"
                            description={
                              <>
                                Esta ação remove o orçamento de <strong>{category?.name ?? "esta categoria"}</strong>{" "}
                                para este mês e não pode ser desfeita.
                              </>
                            }
                            trigger={
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-muted-foreground hover:text-destructive"
                              >
                                Eliminar
                              </Button>
                            }
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                <PiggyBank className="size-5" strokeWidth={2} />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">Ainda não definiu orçamentos para este mês</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Defina um limite por categoria abaixo, ou copie o mês anterior para começar mais depressa.
                </p>
              </div>
              <form action={copyPreviousMonthBudgets}>
                <input type="hidden" name="month" value={month.key} />
                <Button type="submit" variant="outline" size="sm">
                  Copiar orçamentos do mês anterior
                </Button>
              </form>
            </div>
          )}
        </CardContent>
      </Card>

      {availableCategories.length > 0 && (
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Definir orçamento</CardTitle>
          </CardHeader>
          <CardContent>
            <SetBudgetForm month={month.key} categories={availableCategories} />
          </CardContent>
        </Card>
      )}

      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Despesas recorrentes detetadas</CardTitle>
          <p className="text-xs text-muted-foreground">
            Deteção automática com base no histórico dos últimos 6 meses — sem introdução manual necessária.
          </p>
        </CardHeader>
        <CardContent>
          {recurring.length ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Categoria</TableHead>
                    <TableHead>Valor médio</TableHead>
                    <TableHead>Ocorrências</TableHead>
                    <TableHead>Último pagamento</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recurring.map((r) => (
                    <TableRow key={r.key}>
                      <TableCell className="font-medium text-foreground">{r.description}</TableCell>
                      <TableCell className="text-muted-foreground">{r.categoryName ?? "Sem categoria"}</TableCell>
                      <TableCell className="text-destructive">{formatAmountCents(r.averageAmountCents)}</TableCell>
                      <TableCell>{r.occurrences} meses</TableCell>
                      <TableCell>{formatDate(r.lastDate)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Sem despesas recorrentes detetadas ainda — precisa de pelo menos 3 meses de histórico com a mesma
              descrição.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
