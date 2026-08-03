import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { setBudget, deleteBudget, copyPreviousMonthBudgets } from "@/lib/actions/budgets";
import { detectRecurring, lastNMonthKeys, type RecurringTx } from "@/lib/analytics";
import { formatAmountCents, formatDate } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

  const [{ data: categories }, { data: budgets }, { data: monthExpenses }, { data: recentTx }] =
    await Promise.all([
      supabase
        .from("categories")
        .select("id, name")
        .eq("household_id", current.householdId)
        .eq("type", "expense")
        .order("name"),
      supabase
        .from("budgets")
        .select("id, category_id, amount_planned_cents")
        .eq("household_id", current.householdId)
        .eq("month", month.key),
      supabase
        .from("transactions")
        .select("category_id, amount_cents")
        .eq("household_id", current.householdId)
        .lt("amount_cents", 0)
        .gte("date", month.start)
        .lt("date", month.end),
      supabase
        .from("transactions")
        .select("date, amount_cents, description, categories(name)")
        .eq("household_id", current.householdId)
        .gte("date", lastNMonthKeys(6)[0] + "-01"),
    ]);

  const spentByCategory = new Map<string, number>();
  for (const tx of monthExpenses ?? []) {
    if (!tx.category_id) continue;
    spentByCategory.set(tx.category_id, (spentByCategory.get(tx.category_id) ?? 0) + -tx.amount_cents);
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
                    const ratio = budget.amount_planned_cents > 0 ? spent / budget.amount_planned_cents : 0;
                    const barColor = ratio > 1 ? "bg-red-500" : ratio > 0.8 ? "bg-amber-500" : "bg-emerald-500";
                    return (
                      <TableRow key={budget.id}>
                        <TableCell className="font-medium text-foreground">
                          {category?.name ?? "—"}
                        </TableCell>
                        <TableCell>{formatAmountCents(budget.amount_planned_cents)}</TableCell>
                        <TableCell className={ratio > 1 ? "text-red-600" : "text-foreground"}>
                          {formatAmountCents(spent)}
                        </TableCell>
                        <TableCell>
                          <div className="h-2 w-32 overflow-hidden rounded-full bg-muted">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${Math.min(100, ratio * 100)}%` }}
                            />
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
            <div className="flex flex-col items-start gap-3">
              <p className="text-sm text-muted-foreground">Ainda não definiu orçamentos para este mês.</p>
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
                      <TableCell className="text-red-600">{formatAmountCents(r.averageAmountCents)}</TableCell>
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
