import "server-only";
import { resolveMonth } from "@/lib/month";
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
