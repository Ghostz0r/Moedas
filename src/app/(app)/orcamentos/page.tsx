import Link from "next/link";
import { PiggyBank } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { setBudget, deleteBudget, copyPreviousMonthBudgets } from "@/lib/actions/budgets";
import { detectRecurring, lastNMonthKeys, spendByCategoryId, type RecurringTx } from "@/lib/analytics";
import { formatAmountCents, formatDate } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { CategoryIcon } from "@/lib/categoryIcons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// `param` is a "YYYY-MM" query string (?mes=2026-07); falls back to the
// current month when absent or malformed.
function resolveMonth(param?: string) {
  const now = new Date();
  const valid = param && /^\d{4}-\d{2}$/.test(param);
  const year = valid ? Number(param!.slice(0, 4)) : now.getFullYear();
  const monthIndex = valid ? Number(param!.slice(5, 7)) - 1 : now.getMonth();

  const start = new Date(year, monthIndex, 1);
  const end = new Date(year, monthIndex + 1, 1);
  const prev = new Date(year, monthIndex - 1, 1);
  const next = new Date(year, monthIndex + 1, 1);
  const isCurrent = year === now.getFullYear() && monthIndex === now.getMonth();
  const param2 = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

  return {
    key: start.toISOString().slice(0, 10),
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
    prevParam: param2(prev),
    nextParam: param2(next),
    isCurrent,
  };
}

export default async function OrcamentosPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const { mes } = await searchParams;
  const current = await requireHousehold();
  const supabase = await createClient();
  const month = resolveMonth(mes);

  const previousMonthKey = (() => {
    const d = new Date(month.start);
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().slice(0, 10);
  })();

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

  const recurringTx: RecurringTx[] = (recentTx ?? []).map((tx) => ({
    date: tx.date,
    amount_cents: tx.amount_cents,
    description: tx.description,
    categoryName: (tx.categories as unknown as { name: string } | null)?.name ?? null,
  }));
  const recurring = detectRecurring(recurringTx, lastNMonthKeys(6));

  const monthLabel = new Date(month.key).toLocaleDateString("pt-PT", { month: "long", year: "numeric" });

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Orçamentos</h1>
          <p className="mt-1 text-sm text-muted-foreground capitalize">{monthLabel}</p>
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
                            <div className="h-2.5 w-32 overflow-hidden rounded-full bg-muted">
                              <div
                                className={`h-full rounded-full ${barColor} transition-[width] duration-500 ease-out`}
                                style={{ width: `${Math.min(100, ratio * 100)}%` }}
                              />
                            </div>
                            <span className="w-9 text-xs tabular-nums text-muted-foreground">
                              {Math.round(ratio * 100)}%
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <form action={deleteBudget}>
                            <input type="hidden" name="budgetId" value={budget.id} />
                            <Button
                              type="submit"
                              variant="ghost"
                              size="sm"
                              className="text-muted-foreground hover:text-destructive"
                            >
                              Eliminar
                            </Button>
                          </form>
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
            <form action={setBudget} className="flex flex-col gap-3">
              <input type="hidden" name="month" value={month.key} />
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="categoryId">Categoria</Label>
                <Select name="categoryId" required>
                  <SelectTrigger id="categoryId" className="w-full">
                    <SelectValue placeholder="Selecione uma categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableCategories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="amount">Valor planeado</Label>
                <Input id="amount" name="amount" required inputMode="decimal" placeholder="0,00" className="w-32" />
              </div>
              <label className="flex items-center gap-2 text-sm text-foreground">
                <Checkbox name="rollover" />
                Transportar saldo não gasto para o mês seguinte
              </label>
              <Button type="submit" className="mt-1 self-start">
                Guardar
              </Button>
            </form>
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
