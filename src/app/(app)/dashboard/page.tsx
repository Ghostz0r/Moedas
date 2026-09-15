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
  generateInsights,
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
import { Progress } from "@/components/ui/progress";
import { CategoryIcon } from "@/lib/categoryIcons";
import { resolveMonth } from "@/lib/month";
import { cn } from "@/lib/utils";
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
  DistributionBar,
  ExpenseTrendChart,
  HeroNetWorth,
  KpiTile,
  TopCategoriesLineChart,
  TrendLineChart,
} from "./charts";
import { InsightsSection } from "./InsightsSection";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  const { mes } = await searchParams;
  const current = await requireHousehold();
  const supabase = await createClient();

  const now = new Date();
  const month = resolveMonth(mes);
  const monthStart = month.start;

  const [{ data: accounts }, { data: rows }, { data: categories }, { data: budgets }, { data: goals }, { data: personalDebts }] =
    await Promise.all([
      supabase
        .from("accounts")
        .select("id, name, opening_balance_cents")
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
        .select("id, name, target_amount_cents, current_amount_cents, target_date")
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

  // Anchored at the browsed month (defaults to the current one) rather than
  // always "now" — browsing to a past month shows the 6/12 months trailing
  // up to and including it, not a fixed window relative to today.
  const monthAnchor = new Date(month.year, month.monthIndex, 1);
  const months12 = lastNMonthKeys(12, monthAnchor);
  const months6 = lastNMonthKeys(6, monthAnchor);
  const currentMonthKey = months12[months12.length - 1];

  // See the accounts.opening_balance_cents migration — anchors each
  // account's balance to a known-good real figure (from an Enable Banking
  // sync or a balance-aware CSV import) instead of trusting a pure
  // transaction sum, which is only ever partial history. Transactions after
  // the browsed month are excluded so "Saldo por conta"/the hero figure
  // read as "balance as of the end of that month", not today's real one,
  // whenever browsing the past.
  const transactionsUpToMonth = transactions.filter((tx) => tx.date < month.end);
  const openingBalances = new Map((accounts ?? []).map((a) => [a.id, a.opening_balance_cents]));
  const totalOpeningBalance = [...openingBalances.values()].reduce((sum, v) => sum + v, 0);
  const balanceByAccount = balancesByAccount(transactionsUpToMonth, openingBalances);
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

  const balancePoints = balanceTrend(transactions, months12, totalOpeningBalance);
  const monthExpenses = categoryRows.filter((tx) => tx.date.slice(0, 7) === currentMonthKey);
  const categorySpend = categoryTotals(monthExpenses);
  const lastMonthKey = months12[months12.length - 2];
  const lastMonthExpenses = categoryRows.filter((tx) => tx.date.slice(0, 7) === lastMonthKey);
  const categorySpendLastMonth = categoryTotals(lastMonthExpenses);
  const categoryTrendTop5 = categoryMonthlyTrend(categoryRows, months6, 5);

  // Net worth month-over-month growth, for the hero card's badge.
  const prevBalance = balancePoints[balancePoints.length - 2]?.value ?? 0;
  const netWorthDeltaPct = prevBalance !== 0 ? ((totalBalance - prevBalance) / Math.abs(prevBalance)) * 100 : null;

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

  // Recent transactions — most recent 8 as of the browsed month, from the
  // already-fetched full set (defaults to today's absolute latest 8).
  const recentTransactions = (rows ?? [])
    .filter((r) => r.date < month.end)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);

  // "Contas a pagar" — recurring expenses due soon, estimated as last
  // charge + ~1 month, computed straight from history (no separate table).
  const recurringTx: RecurringTx[] = (rows ?? []).map((row) => ({
    date: row.date,
    amount_cents: row.amount_cents,
    description: row.description,
    categoryName: (row.categories as unknown as { name: string } | null)?.name ?? null,
  }));
  const allUpcomingBills = detectRecurring(recurringTx, months6)
    .map((r) => {
      const next = new Date(r.lastDate);
      next.setMonth(next.getMonth() + 1);
      return { ...r, nextDate: next.toISOString().slice(0, 10) };
    })
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate));
  const upcomingBills = allUpcomingBills.slice(0, 5);
  const in7Days = new Date(now);
  in7Days.setDate(in7Days.getDate() + 7);
  const in7DaysIso = in7Days.toISOString().slice(0, 10);
  const nowIso = now.toISOString().slice(0, 10);
  const billsDueThisWeek = allUpcomingBills.filter((b) => b.nextDate >= nowIso && b.nextDate <= in7DaysIso);
  const billsDueWithin7Days = billsDueThisWeek.length;
  const billsDueAmountCents = billsDueThisWeek.reduce((sum, b) => sum + b.averageAmountCents, 0);

  // Insights ("bills due this week", "goal on track") are inherently about
  // right now, not a retrospective month — only compute/show them for the
  // current month so they don't read as if they apply to a past one.
  const insights = month.isCurrent
    ? generateInsights({
        categoryThisMonth: categorySpend,
        categoryLastMonth: categorySpendLastMonth,
        netThisMonth,
        netLastMonth,
        goals: (goals ?? []).map((g) => ({
          name: g.name,
          currentAmountCents: g.current_amount_cents,
          targetAmountCents: g.target_amount_cents,
          targetDate: g.target_date,
        })),
        recurring: allUpcomingBills,
        billsDueWithin7Days,
        billsDueAmountCents,
        expensesThisMonth: recurringTx.filter((t) => t.date.slice(0, 7) === currentMonthKey),
        expensesBaseline: recurringTx.filter(
          (t) => months6.includes(t.date.slice(0, 7)) && t.date.slice(0, 7) !== currentMonthKey,
        ),
        budgets: (budgets ?? []).map((b) => ({
          categoryName: categories?.find((c) => c.id === b.category_id)?.name ?? "categoria",
          spentCents: spentByCategoryIdMap.get(b.category_id) ?? 0,
          budgetCents: b.amount_planned_cents,
        })),
        daysElapsedInMonth: now.getDate(),
        daysInMonth: new Date(month.year, month.monthIndex + 1, 0).getDate(),
        accountBalances: (accounts ?? []).map((a) => ({
          name: a.name,
          balanceCents: balanceByAccount.get(a.id) ?? 0,
        })),
      })
    : [];

  // The live "today" kicker only makes sense for the current month — a
  // browsed past/future month shows its own label instead ("agosto de
  // 2026"), same wording as Orçamentos' equivalent navigator.
  const dateKicker = new Intl.DateTimeFormat("pt-PT", { weekday: "long", day: "numeric", month: "long" }).format(now);
  const rawKicker = month.isCurrent ? dateKicker : month.label;
  const kickerText = rawKicker.charAt(0).toUpperCase() + rawKicker.slice(1);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h6 className="mb-1 text-primary">{kickerText}</h6>
          <h1 className="m-0 text-foreground">{current.householdName}</h1>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <Button asChild variant="outline" size="sm">
              <Link href={`/dashboard?mes=${month.prevParam}`}>← Anterior</Link>
            </Button>
            {!month.isCurrent && (
              <Button asChild variant="ghost" size="sm">
                <Link href="/dashboard">Mês atual</Link>
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <Link href={`/dashboard?mes=${month.nextParam}`}>Seguinte →</Link>
            </Button>
          </div>
          <Button asChild>
            <Link href="/transacoes">+ Adicionar transação</Link>
          </Button>
        </div>
      </div>

      <section className="flex flex-col gap-4">
        <HeroNetWorth value={totalBalance} deltaPct={netWorthDeltaPct} data={balancePoints} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
        </div>
      </section>

      <InsightsSection insights={insights} />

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
            <CardTitle className="text-sm font-medium">Distribuição de despesas ({month.label})</CardTitle>
          </CardHeader>
          <CardContent>
            <DistributionBar data={categorySpend} />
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

      <section className="grid min-w-0 gap-6 lg:grid-cols-[1.7fr_1fr] lg:items-start">
        <div className="flex min-w-0 flex-col gap-8">
          <div>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="m-0">Despesas por categoria</h3>
              <Link href="/planeamento?vista=acompanhar" className="text-sm">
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
                        <TableHead className="text-right">Orçamento</TableHead>
                        <TableHead className="text-right">Gasto</TableHead>
                        <TableHead className="text-right">Restante</TableHead>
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
                            <TableCell>
                              <span className="flex items-center gap-2.5">
                                <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                  <CategoryIcon name={category?.name} className="size-3.5" />
                                </span>
                                {category?.name ?? "—"}
                              </span>
                            </TableCell>
                            <TableCell className="font-numeric text-right text-muted-foreground">
                              {formatAmountCents(budget.amount_planned_cents)}
                            </TableCell>
                            <TableCell className="font-numeric text-right">{formatAmountCents(spent)}</TableCell>
                            <TableCell
                              className={cn(
                                "font-numeric text-right font-medium",
                                remaining < 0 ? "text-destructive" : "text-foreground",
                              )}
                            >
                              {formatAmountCents(remaining)}
                            </TableCell>
                            <TableCell>
                              {ratio >= 1 ? (
                                <Badge variant="destructive" dot>Excedido</Badge>
                              ) : ratio >= 0.85 ? (
                                <Badge variant="warning" dot>Perto do limite</Badge>
                              ) : (
                                <Badge variant="success" dot>Dentro do previsto</Badge>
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
                    <Link href="/planeamento?vista=planear" className="underline">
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
                            <TableCell>
                              <span className="flex items-center gap-2">
                                <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                  <CategoryIcon name={category?.name} className="size-3.5" />
                                </span>
                                {tx.description || category?.name || "—"}
                              </span>
                            </TableCell>
                            <TableCell className="text-muted-foreground">{category?.name ?? "—"}</TableCell>
                            <TableCell className="text-muted-foreground">{account?.name}</TableCell>
                            <TableCell
                              className={`font-numeric text-right font-medium ${tx.amount_cents < 0 ? "text-foreground" : "text-success"}`}
                            >
                              {tx.amount_cents < 0 ? "" : "+"}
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
                        <Progress value={ratio * 100} size="sm" />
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
            <CardTitle>Top 5 categorias (6 meses)</CardTitle>
          </CardHeader>
          <CardContent>
            <TopCategoriesLineChart trend={categoryTrendTop5} />
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
