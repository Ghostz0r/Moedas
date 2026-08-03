import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { formatAmountCents, formatDate } from "@/lib/format";
import { recordPersonalDebtPayment } from "@/lib/actions/personalDebts";
import {
  balancesByAccount,
  balanceTrend,
  categoryMonthlyTrend,
  categoryTotals,
  detectRecurring,
  lastNMonthKeys,
  monthlyIncomeExpense,
  spendByCategoryId,
  type RecurringTx,
  type Tx,
} from "@/lib/analytics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  BalanceAreaChart,
  CategoryStackedChart,
  DistributionBar,
  ExpenseTrendChart,
  KpiTile,
  TrendLineChart,
} from "./charts";

export default async function DashboardPage() {
  const current = await requireHousehold();
  const supabase = await createClient();

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);

  const [{ data: accounts }, { data: rows }, { data: categories }, { data: budgets }, { data: goals }, { data: personalDebts }] =
    await Promise.all([
      supabase
        .from("accounts")
        .select("id, name")
        .eq("household_id", current.householdId)
        .order("name"),
      supabase
        .from("transactions")
        .select(
          "account_id, category_id, amount_cents, date, description, accounts(name), categories(name), transaction_splits(category_id, amount_cents, categories(name))",
        )
        .eq("household_id", current.householdId)
        .order("date"),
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
        .eq("month", monthStart),
      supabase
        .from("savings_goals")
        .select("id, name, target_amount_cents, current_amount_cents")
        .eq("household_id", current.householdId)
        .order("created_at", { ascending: true })
        .limit(3),
      supabase
        .from("personal_debts")
        .select("id, counterparty, balance_cents, principal_cents")
        .eq("household_id", current.householdId)
        .eq("direction", "devemos")
        .is("settled_at", null)
        .order("created_at", { ascending: true }),
    ]);

  // Transaction-level totals (balances, income/expense flow) always use the
  // transaction's own amount — splitting only changes how a transaction's
  // total is categorized, not how much money moved.
  const transactions: Tx[] = (rows ?? []).map((row) => ({
    account_id: row.account_id,
    amount_cents: row.amount_cents,
    date: row.date,
    categoryName: (row.categories as unknown as { name: string } | null)?.name ?? null,
  }));

  // Category-level breakdowns instead expand split transactions into one row
  // per split category, so a split grocery receipt shows up under each of
  // its categories rather than only its (now-unused) default category.
  const categoryRows: Tx[] = (rows ?? []).flatMap((row) => {
    const splits = row.transaction_splits as unknown as
      | { amount_cents: number; categories: { name: string } | null }[]
      | null;
    if (splits?.length) {
      return splits.map((s) => ({
        account_id: row.account_id,
        amount_cents: s.amount_cents,
        date: row.date,
        categoryName: s.categories?.name ?? null,
      }));
    }
    return [
      {
        account_id: row.account_id,
        amount_cents: row.amount_cents,
        date: row.date,
        categoryName: (row.categories as unknown as { name: string } | null)?.name ?? null,
      },
    ];
  });

  const months12 = lastNMonthKeys(12);
  const months6 = lastNMonthKeys(6);
  const currentMonthKey = months12[months12.length - 1];

  const balanceByAccount = balancesByAccount(transactions);
  const totalBalance = [...balanceByAccount.values()].reduce((sum, v) => sum + v, 0);

  const flows = monthlyIncomeExpense(transactions, months12);
  const thisFlow = flows[flows.length - 1];
  const lastFlow = flows[flows.length - 2];
  const netThisMonth = thisFlow.income - thisFlow.expenses;
  const netLastMonth = lastFlow.income - lastFlow.expenses;
  const savingsRate = thisFlow.income > 0 ? (netThisMonth / thisFlow.income) * 100 : 0;
  const lastSavingsRate = lastFlow.income > 0 ? (netLastMonth / lastFlow.income) * 100 : 0;

  // The flip side of "taxa de poupança": what share of income went out the
  // door. >=100% means spending more than came in this month.
  const expenseRatio = thisFlow.income > 0 ? (thisFlow.expenses / thisFlow.income) * 100 : thisFlow.expenses > 0 ? Infinity : 0;
  const lastExpenseRatio = lastFlow.income > 0 ? (lastFlow.expenses / lastFlow.income) * 100 : lastFlow.expenses > 0 ? Infinity : 0;

  // `higherIsBetter` flips the color rule: a rise in income/savings is good,
  // but a rise in expenses is bad — same math, opposite verdict.
  function delta(
    curr: number,
    previous: number,
    higherIsBetter: boolean,
  ): { text: string; tone: "good" | "bad" | "neutral" } {
    if (previous === 0 && curr === 0) return { text: "Sem variação", tone: "neutral" };
    if (!Number.isFinite(curr) || !Number.isFinite(previous)) {
      return { text: "Sem receitas este período", tone: "neutral" };
    }
    const diff = curr - previous;
    const pct = previous !== 0 ? Math.round((diff / Math.abs(previous)) * 100) : 100;
    const sign = diff >= 0 ? "+" : "";
    const isGood = higherIsBetter ? diff > 0 : diff < 0;
    return {
      text: `${sign}${pct}% vs. mês anterior`,
      tone: diff === 0 ? "neutral" : isGood ? "good" : "bad",
    };
  }

  const balancePoints = balanceTrend(transactions, months12);
  const monthExpenses = categoryRows.filter((tx) => tx.date.slice(0, 7) === currentMonthKey);
  const categorySpend = categoryTotals(monthExpenses);
  const categoryTrend = categoryMonthlyTrend(categoryRows, months6);

  // Budget-vs-actual for the current month, split-aware.
  const spentByCategoryIdMap = spendByCategoryId(
    (rows ?? [])
      .filter((r) => r.date.slice(0, 7) === currentMonthKey)
      .map((r) => ({
        category_id: r.category_id,
        amount_cents: r.amount_cents,
        transaction_splits: r.transaction_splits as { category_id: string; amount_cents: number }[] | null,
      })),
  );

  // Recent transactions — most recent 8, from the already-fetched full set.
  const recentTransactions = [...(rows ?? [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);

  // "Contas a pagar" — recurring expenses due soon, estimated as last
  // charge + ~1 month, computed straight from history (no separate table).
  const recurringTx: RecurringTx[] = (rows ?? []).map((row) => ({
    date: row.date,
    amount_cents: row.amount_cents,
    description: row.description,
    categoryName: (row.categories as unknown as { name: string } | null)?.name ?? null,
  }));
  const upcomingBills = detectRecurring(recurringTx, months6)
    .map((r) => {
      const next = new Date(r.lastDate);
      next.setMonth(next.getMonth() + 1);
      return { ...r, nextDate: next.toISOString().slice(0, 10) };
    })
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
    .slice(0, 5);

  const dateKicker = new Intl.DateTimeFormat("pt-PT", { weekday: "long", day: "numeric", month: "long" }).format(now);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-end justify-between">
        <div>
          <h6 className="mb-1 text-primary">{dateKicker.charAt(0).toUpperCase() + dateKicker.slice(1)}</h6>
          <h1 className="m-0 text-foreground">{current.householdName}</h1>
        </div>
        <Button asChild>
          <Link href="/transacoes">+ Adicionar transação</Link>
        </Button>
      </div>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <KpiTile label="Saldo total" value={formatAmountCents(totalBalance)} />
        <KpiTile
          label="Receitas (mês)"
          value={formatAmountCents(thisFlow.income)}
          delta={delta(thisFlow.income, lastFlow.income, true)}
        />
        <KpiTile
          label="Despesas (mês)"
          value={formatAmountCents(thisFlow.expenses)}
          delta={delta(thisFlow.expenses, lastFlow.expenses, false)}
        />
        <KpiTile
          label="Despesas vs. receitas"
          value={Number.isFinite(expenseRatio) ? `${Math.round(expenseRatio)}%` : "—"}
          delta={delta(expenseRatio, lastExpenseRatio, false)}
          valueTone={!Number.isFinite(expenseRatio) || expenseRatio >= 100 ? "bad" : "neutral"}
        />
        <KpiTile
          label="Taxa de poupança"
          value={`${Math.round(savingsRate)}%`}
          delta={delta(savingsRate, lastSavingsRate, true)}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Tendência de despesas — 6 meses</CardTitle>
          </CardHeader>
          <CardContent>
            <ExpenseTrendChart data={flows.slice(-6)} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Distribuição de despesas (mês atual)</CardTitle>
          </CardHeader>
          <CardContent>
            <DistributionBar data={categorySpend} />
          </CardContent>
        </Card>
      </section>

      <section className="grid min-w-0 gap-6 lg:grid-cols-[1.7fr_1fr] lg:items-start">
        <div className="flex min-w-0 flex-col gap-8">
          <div>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="m-0">Despesas por categoria</h3>
              <Link href="/orcamentos" className="text-sm">
                Ver orçamentos →
              </Link>
            </div>
            <Card size="sm">
              <CardContent className="p-0">
                {budgets?.length ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Categoria</TableHead>
                        <TableHead>Orçamento</TableHead>
                        <TableHead>Gasto</TableHead>
                        <TableHead>Restante</TableHead>
                        <TableHead>Estado</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {budgets.map((budget) => {
                        const category = categories?.find((c) => c.id === budget.category_id);
                        const spent = spentByCategoryIdMap.get(budget.category_id) ?? 0;
                        const remaining = budget.amount_planned_cents - spent;
                        const ratio = budget.amount_planned_cents > 0 ? spent / budget.amount_planned_cents : 0;
                        return (
                          <TableRow key={budget.id}>
                            <TableCell>{category?.name ?? "—"}</TableCell>
                            <TableCell>{formatAmountCents(budget.amount_planned_cents)}</TableCell>
                            <TableCell>{formatAmountCents(spent)}</TableCell>
                            <TableCell className={remaining < 0 ? "text-red-600" : ""}>
                              {formatAmountCents(remaining)}
                            </TableCell>
                            <TableCell>
                              {ratio >= 1 ? (
                                <Badge variant="destructive">Excedido</Badge>
                              ) : ratio >= 0.85 ? (
                                <Badge variant="secondary">Perto do limite</Badge>
                              ) : (
                                <Badge variant="outline">Dentro do previsto</Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="p-4 text-sm text-muted-foreground">
                    Ainda não definiu orçamentos este mês.{" "}
                    <Link href="/orcamentos" className="underline">
                      Definir agora →
                    </Link>
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <div>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="m-0">Transações recentes</h3>
              <Link href="/transacoes" className="text-sm">
                Ver tudo →
              </Link>
            </div>
            <Card size="sm">
              <CardContent className="p-0">
                {recentTransactions.length ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Data</TableHead>
                        <TableHead>Descrição</TableHead>
                        <TableHead>Categoria</TableHead>
                        <TableHead>Conta</TableHead>
                        <TableHead className="text-right">Montante</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentTransactions.map((tx, i) => {
                        const account = tx.accounts as unknown as { name: string } | null;
                        const category = tx.categories as unknown as { name: string } | null;
                        return (
                          <TableRow key={i}>
                            <TableCell>{formatDate(tx.date)}</TableCell>
                            <TableCell>{tx.description || category?.name || "—"}</TableCell>
                            <TableCell className="text-muted-foreground">{category?.name ?? "—"}</TableCell>
                            <TableCell className="text-muted-foreground">{account?.name}</TableCell>
                            <TableCell
                              className={`text-right ${tx.amount_cents < 0 ? "text-red-600" : "text-emerald-600"}`}
                            >
                              {formatAmountCents(tx.amount_cents)}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="p-4 text-sm text-muted-foreground">Ainda não há transações.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-8">
          <div>
            <h3 className="mb-3">Contas a pagar</h3>
            <Card size="sm">
              <CardContent className="p-0">
                {upcomingBills.length ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Conta</TableHead>
                        <TableHead>Previsto</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {upcomingBills.map((bill) => (
                        <TableRow key={bill.key}>
                          <TableCell>
                            {bill.description} — {formatAmountCents(bill.averageAmountCents)}
                          </TableCell>
                          <TableCell className="text-muted-foreground">{formatDate(bill.nextDate)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="p-4 text-sm text-muted-foreground">
                    Sem despesas recorrentes detetadas — precisa de pelo menos 3 meses de histórico.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <div>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="m-0">Dívidas pessoais</h3>
              <Link href="/dividas" className="text-sm">
                Ver todas →
              </Link>
            </div>
            <Card size="sm">
              <CardContent className="flex flex-col gap-3">
                {personalDebts?.length ? (
                  personalDebts.map((debt) => (
                    <div key={debt.id} className="flex flex-col gap-1.5 border-b border-border pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <p className="text-sm font-medium text-foreground">{debt.counterparty}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatAmountCents(debt.balance_cents)} de {formatAmountCents(debt.principal_cents)}
                        </p>
                      </div>
                      <form action={recordPersonalDebtPayment} className="flex items-center gap-2">
                        <input type="hidden" name="debtId" value={debt.id} />
                        <Input name="amount" placeholder="0,00" inputMode="decimal" className="h-8 w-24" />
                        <Button type="submit" variant="outline" size="sm">
                          Registar
                        </Button>
                      </form>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">Sem dívidas pessoais por pagar.</p>
                )}
              </CardContent>
            </Card>
          </div>

          <div>
            <h3 className="mb-3">Objetivos de poupança</h3>
            <Card size="sm">
              <CardContent className="flex flex-col gap-4">
                {goals?.length ? (
                  goals.map((goal) => {
                    const ratio = goal.target_amount_cents > 0 ? goal.current_amount_cents / goal.target_amount_cents : 0;
                    return (
                      <div key={goal.id}>
                        <div className="mb-1.5 flex justify-between text-[13px]">
                          <span className="font-medium text-foreground">{goal.name}</span>
                          <span className="text-muted-foreground">
                            {formatAmountCents(goal.current_amount_cents)} / {formatAmountCents(goal.target_amount_cents)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${Math.min(100, ratio * 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-sm text-muted-foreground">Ainda não tem objetivos.</p>
                )}
                <Button asChild variant="ghost" size="sm" className="self-start">
                  <Link href="/objetivos">+ Novo objetivo</Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Receitas vs. despesas (12 meses)</CardTitle>
          </CardHeader>
          <CardContent>
            <TrendLineChart data={flows} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Saldo ao longo do tempo</CardTitle>
          </CardHeader>
          <CardContent>
            <BalanceAreaChart data={balancePoints} />
          </CardContent>
        </Card>
      </section>

      <section>
        <Card>
          <CardHeader>
            <CardTitle>Categorias ao longo do tempo (6 meses)</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryStackedChart trend={categoryTrend} />
          </CardContent>
        </Card>
      </section>

      <section>
        <h3 className="mb-3">Saldo por conta</h3>
        <Card size="sm">
          <CardContent className="divide-y divide-border">
            {accounts?.length ? (
              accounts.map((account) => (
                <div key={account.id} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                  <span className="text-sm text-foreground">{account.name}</span>
                  <span className="text-sm font-medium text-foreground">
                    {formatAmountCents(balanceByAccount.get(account.id) ?? 0)}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">Ainda não tem contas.</p>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
