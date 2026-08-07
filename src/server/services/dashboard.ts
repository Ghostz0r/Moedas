import "server-only";
import { resolveMonth } from "@/lib/month";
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
  type Insight,
  type RecurringTx,
  type Tx,
} from "@/lib/analytics";
import { ServiceError } from "@/server/http";
import type { ServiceContext } from "@/server/services/transactions";
import { listAccountsWithBalances } from "@/server/services/accounts";

export type DashboardSummary = {
  month: string; // "YYYY-MM"
  netWorthCents: number;
  incomeCents: number;
  expenseCents: number;
  topCategories: { name: string; amountCents: number }[];
};

const TOP_CATEGORIES_LIMIT = 5;

// Deliberately slim — NOT a port of src/lib/analytics.ts (insights,
// forecast, sparklines, upcoming bills). Mobile's dashboard needs "what do
// I have, what did I spend this month" at a glance; the richer web-only
// analytics stay web-only unless there's a real reason to bring them over.
export async function getDashboardSummary(ctx: ServiceContext, monthParam?: string): Promise<DashboardSummary> {
  const month = resolveMonth(monthParam);

  const [accounts, { data: monthTx, error: txError }] = await Promise.all([
    listAccountsWithBalances(ctx),
    ctx.supabase
      .from("transactions")
      .select("amount_cents, category_id, categories(name)")
      .eq("household_id", ctx.householdId)
      .gte("date", month.start)
      .lt("date", month.end),
  ]);

  if (txError) {
    throw new ServiceError("Não foi possível obter o resumo do painel.", 500);
  }

  const netWorthCents = accounts.reduce((sum, a) => sum + a.balanceCents, 0);

  let incomeCents = 0;
  let expenseCents = 0;
  const byCategory = new Map<string, number>();

  for (const tx of monthTx ?? []) {
    if (tx.amount_cents >= 0) {
      incomeCents += tx.amount_cents;
      continue;
    }
    expenseCents += -tx.amount_cents;
    const category = tx.categories as unknown as { name: string } | { name: string }[] | null;
    const categoryName = (Array.isArray(category) ? category[0]?.name : category?.name) ?? "Sem categoria";
    byCategory.set(categoryName, (byCategory.get(categoryName) ?? 0) + -tx.amount_cents);
  }

  const topCategories = [...byCategory.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_CATEGORIES_LIMIT)
    .map(([name, amountCents]) => ({ name, amountCents }));

  return {
    month: `${month.year}-${String(month.monthIndex + 1).padStart(2, "0")}`,
    netWorthCents,
    incomeCents,
    expenseCents,
    topCategories,
  };
}

export type FullDashboard = {
  month: string;
  monthLabel: string;
  isCurrentMonth: boolean;
  netWorthCents: number;
  netWorthDeltaPct: number | null;
  thisMonth: { incomeCents: number; expensesCents: number };
  lastMonth: { incomeCents: number; expensesCents: number };
  accounts: { id: string; name: string; balanceCents: number }[];
  categorySpend: { label: string; valueCents: number }[];
  flows12mo: { key: string; label: string; incomeCents: number; expensesCents: number }[];
  balancePoints: { key: string; label: string; valueCents: number }[];
  categoryTrendTop5: { categories: string[]; months: { key: string; label: string; values: Record<string, number> }[] };
  upcomingBills: { key: string; description: string; averageAmountCents: number; nextDate: string }[];
  insights: Insight[];
};

// Full port of dashboard/page.tsx's data wiring — reuses the exact same
// pure functions from src/lib/analytics.ts, just returning JSON instead of
// rendering JSX. Unlike getDashboardSummary() above (deliberately kept
// slim), this exists because the mobile app needs genuine parity with the
// web dashboard (insights, upcoming bills, charts) — see the api-mobile
// plan's "fully featured" follow-up. Goals/budgets/personal-debts/recent-
// transactions are deliberately NOT re-returned here even though the web
// page shows compact widgets for them — the mobile app has full dedicated
// screens for all of those already (Objetivos/Orçamentos/Dívidas/
// Transações tabs), so duplicating them here would just be redundant UI,
// not missing parity. They're still fetched internally, though — generateInsights()
// needs them for its own goal-on-track/budget-risk insight computations.
export async function getFullDashboard(ctx: ServiceContext, monthParam?: string): Promise<FullDashboard> {
  const month = resolveMonth(monthParam);
  const now = new Date();

  const [
    { data: accountRows, error: accountsError },
    { data: rows, error: rowsError },
    { data: budgetRows, error: budgetsError },
    { data: goalRows, error: goalsError },
  ] = await Promise.all([
    ctx.supabase
      .from("accounts")
      .select("id, name, opening_balance_cents")
      .eq("household_id", ctx.householdId)
      .order("name"),
    ctx.supabase
      .from("transactions")
      .select(
        "account_id, category_id, amount_cents, date, description, categories(name), transaction_splits(category_id, amount_cents, categories(name))",
      )
      .eq("household_id", ctx.householdId)
      .order("date"),
    ctx.supabase
      .from("budgets")
      .select("category_id, amount_planned_cents, categories(name)")
      .eq("household_id", ctx.householdId)
      .eq("month", month.start),
    ctx.supabase
      .from("savings_goals")
      .select("name, target_amount_cents, current_amount_cents, target_date")
      .eq("household_id", ctx.householdId)
      .order("created_at", { ascending: true })
      .limit(3),
  ]);

  if (accountsError || rowsError || budgetsError || goalsError) {
    throw new ServiceError("Não foi possível obter o painel.", 500);
  }

  const transactions: Tx[] = (rows ?? []).map((row) => ({
    account_id: row.account_id,
    amount_cents: row.amount_cents,
    date: row.date,
    categoryName: (row.categories as unknown as { name: string } | null)?.name ?? null,
  }));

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

  const monthAnchor = new Date(month.year, month.monthIndex, 1);
  const months12 = lastNMonthKeys(12, monthAnchor);
  const months6 = lastNMonthKeys(6, monthAnchor);
  const currentMonthKey = months12[months12.length - 1];
  const lastMonthKey = months12[months12.length - 2];

  const transactionsUpToMonth = transactions.filter((tx) => tx.date < month.end);
  const openingBalances = new Map((accountRows ?? []).map((a) => [a.id, a.opening_balance_cents]));
  const totalOpeningBalance = [...openingBalances.values()].reduce((sum, v) => sum + v, 0);
  const balanceByAccount = balancesByAccount(transactionsUpToMonth, openingBalances);
  const totalBalance = [...balanceByAccount.values()].reduce((sum, v) => sum + v, 0);

  const flows = monthlyIncomeExpense(transactions, months12);
  const thisFlow = flows[flows.length - 1];
  const lastFlow = flows[flows.length - 2];
  const netThisMonth = thisFlow.income - thisFlow.expenses;
  const netLastMonth = lastFlow.income - lastFlow.expenses;

  const balancePoints = balanceTrend(transactions, months12, totalOpeningBalance);
  const monthExpenses = categoryRows.filter((tx) => tx.date.slice(0, 7) === currentMonthKey);
  const categorySpend = categoryTotals(monthExpenses);
  const lastMonthExpenses = categoryRows.filter((tx) => tx.date.slice(0, 7) === lastMonthKey);
  const categorySpendLastMonth = categoryTotals(lastMonthExpenses);
  const categoryTrendTop5 = categoryMonthlyTrend(categoryRows, months6, 5);

  const prevBalance = balancePoints[balancePoints.length - 2]?.value ?? 0;
  const netWorthDeltaPct = prevBalance !== 0 ? ((totalBalance - prevBalance) / Math.abs(prevBalance)) * 100 : null;

  const spentByCategoryIdMap = spendByCategoryId(
    (rows ?? [])
      .filter((r) => r.date.slice(0, 7) === currentMonthKey)
      .map((r) => ({
        category_id: r.category_id,
        amount_cents: r.amount_cents,
        transaction_splits: r.transaction_splits as { category_id: string; amount_cents: number }[] | null,
      })),
  );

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

  const insights = month.isCurrent
    ? generateInsights({
        categoryThisMonth: categorySpend,
        categoryLastMonth: categorySpendLastMonth,
        netThisMonth,
        netLastMonth,
        goals: (goalRows ?? []).map((g) => ({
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
        budgets: (budgetRows ?? []).map((b) => {
          const category = b.categories as unknown as { name: string } | { name: string }[] | null;
          const categoryName = Array.isArray(category) ? category[0]?.name : category?.name;
          return {
            categoryName: categoryName ?? "categoria",
            spentCents: spentByCategoryIdMap.get(b.category_id) ?? 0,
            budgetCents: b.amount_planned_cents,
          };
        }),
        daysElapsedInMonth: now.getDate(),
        daysInMonth: new Date(month.year, month.monthIndex + 1, 0).getDate(),
        accountBalances: (accountRows ?? []).map((a) => ({
          name: a.name,
          balanceCents: balanceByAccount.get(a.id) ?? 0,
        })),
      })
    : [];

  return {
    month: `${month.year}-${String(month.monthIndex + 1).padStart(2, "0")}`,
    monthLabel: month.label,
    isCurrentMonth: month.isCurrent,
    netWorthCents: totalBalance,
    netWorthDeltaPct,
    thisMonth: { incomeCents: thisFlow.income, expensesCents: thisFlow.expenses },
    lastMonth: { incomeCents: lastFlow.income, expensesCents: lastFlow.expenses },
    accounts: (accountRows ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      balanceCents: balanceByAccount.get(a.id) ?? 0,
    })),
    categorySpend: categorySpend.map((c) => ({ label: c.label, valueCents: c.value })),
    flows12mo: flows.map((f) => ({ key: f.key, label: f.label, incomeCents: f.income, expensesCents: f.expenses })),
    balancePoints: balancePoints.map((p) => ({ key: p.key, label: p.label, valueCents: p.value })),
    categoryTrendTop5,
    upcomingBills: upcomingBills.map((b) => ({
      key: b.key,
      description: b.description,
      averageAmountCents: b.averageAmountCents,
      nextDate: b.nextDate,
    })),
    insights,
  };
}
