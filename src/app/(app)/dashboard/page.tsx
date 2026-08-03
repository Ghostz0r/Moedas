import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { formatAmountCents } from "@/lib/format";
import {
  balancesByAccount,
  balanceTrend,
  categoryMonthlyTrend,
  categoryTotals,
  lastNMonthKeys,
  monthlyIncomeExpense,
  type Tx,
} from "@/lib/analytics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BalanceAreaChart,
  CategoryBarChart,
  CategoryStackedChart,
  KpiTile,
  TrendLineChart,
} from "./charts";

export default async function DashboardPage() {
  const current = await requireHousehold();
  const supabase = await createClient();

  const [{ data: accounts }, { data: rows }] = await Promise.all([
    supabase
      .from("accounts")
      .select("id, name")
      .eq("household_id", current.householdId)
      .order("name"),
    supabase
      .from("transactions")
      .select("account_id, amount_cents, date, categories(name), transaction_splits(amount_cents, categories(name))")
      .eq("household_id", current.householdId)
      .order("date"),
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

  // `higherIsBetter` flips the color rule: a rise in income/savings is good,
  // but a rise in expenses is bad — same math, opposite verdict.
  function delta(
    curr: number,
    previous: number,
    higherIsBetter: boolean,
  ): { text: string; tone: "good" | "bad" | "neutral" } {
    if (previous === 0 && curr === 0) return { text: "Sem variação", tone: "neutral" };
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

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-900">{current.householdName}</h1>
        <p className="mt-1 text-sm text-zinc-500">Resumo financeiro</p>
      </div>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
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
          label="Poupança líquida (mês)"
          value={formatAmountCents(netThisMonth)}
          delta={delta(netThisMonth, netLastMonth, true)}
        />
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

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Gastos por categoria (mês atual)</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryBarChart data={categorySpend} />
          </CardContent>
        </Card>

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
        <h2 className="mb-3 text-sm font-medium text-zinc-700">Saldo por conta</h2>
        <Card size="sm">
          <CardContent className="divide-y divide-border">
            {accounts?.length ? (
              accounts.map((account) => (
                <div key={account.id} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                  <span className="text-sm text-zinc-900">{account.name}</span>
                  <span className="text-sm font-medium text-zinc-900">
                    {formatAmountCents(balanceByAccount.get(account.id) ?? 0)}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-sm text-zinc-400">Ainda não tem contas.</p>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
