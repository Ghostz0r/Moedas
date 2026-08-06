import "server-only";
import { resolveMonth } from "@/lib/month";
import { spendByCategoryId } from "@/lib/analytics";
import { ServiceError } from "@/server/http";
import type { ServiceContext } from "@/server/services/transactions";

export type BudgetStatus = {
  categoryId: string;
  categoryName: string;
  budgetCents: number;
  spentCents: number;
};

// Read-only for Phase 1 — mirrors orcamentos/page.tsx's core "planned vs
// spent" comparison (split-aware via the same spendByCategoryId() helper),
// deliberately without its rollover-carry/forecast/recent-transactions
// extras. Budget writes and the richer web view stay web-only until Phase 2.
export async function listBudgetStatus(ctx: ServiceContext, monthParam?: string): Promise<BudgetStatus[]> {
  const month = resolveMonth(monthParam);

  const [{ data: budgets, error: budgetsError }, { data: monthExpenses, error: txError }] = await Promise.all([
    ctx.supabase
      .from("budgets")
      .select("category_id, amount_planned_cents, categories(name)")
      .eq("household_id", ctx.householdId)
      .eq("month", month.key),
    ctx.supabase
      .from("transactions")
      .select("category_id, amount_cents, transaction_splits(category_id, amount_cents)")
      .eq("household_id", ctx.householdId)
      .lt("amount_cents", 0)
      .gte("date", month.start)
      .lt("date", month.end),
  ]);

  if (budgetsError || txError) {
    throw new ServiceError("Não foi possível obter os orçamentos.", 500);
  }

  const spentByCategory = spendByCategoryId(monthExpenses ?? []);

  return (budgets ?? []).map((b) => {
    const category = b.categories as unknown as { name: string } | { name: string }[] | null;
    const categoryName = Array.isArray(category) ? category[0]?.name : category?.name;
    return {
      categoryId: b.category_id,
      categoryName: categoryName ?? "",
      budgetCents: b.amount_planned_cents,
      spentCents: spentByCategory.get(b.category_id) ?? 0,
    };
  });
}
