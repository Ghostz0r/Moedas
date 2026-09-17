import "server-only";
import { resolveMonth } from "@/lib/month";
import { spendByCategoryId } from "@/lib/analytics";
import { parseAmountToCents } from "@/lib/format";
import { ServiceError } from "@/server/http";
import type { ServiceContext } from "@/server/services/transactions";

export type BudgetStatus = {
  id: string;
  categoryId: string;
  categoryName: string;
  budgetCents: number;
  spentCents: number;
  rollover: boolean;
};

// Used by the mobile app's /api/v1/budgets — mirrors Planeamento's
// Acompanhar tab's core "planned vs spent" comparison (split-aware via the
// same spendByCategoryId() helper), deliberately without its
// rollover-carry/forecast/recent-transactions extras.
export async function listBudgetStatus(ctx: ServiceContext, monthParam?: string): Promise<BudgetStatus[]> {
  const month = resolveMonth(monthParam);

  const [{ data: budgets, error: budgetsError }, { data: monthExpenses, error: txError }] = await Promise.all([
    ctx.supabase
      .from("budgets")
      .select("id, category_id, amount_planned_cents, rollover, categories(name)")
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
      id: b.id,
      categoryId: b.category_id,
      categoryName: categoryName ?? "",
      budgetCents: b.amount_planned_cents,
      spentCents: spentByCategory.get(b.category_id) ?? 0,
      rollover: b.rollover,
    };
  });
}

export async function setBudget(
  ctx: ServiceContext,
  input: { categoryId: string; month: string; amount: string; rollover?: boolean },
) {
  if (!input.categoryId || !input.month || !input.amount) {
    throw new ServiceError("Preencha categoria, mês e valor.", 400);
  }

  let amountCents: number;
  try {
    amountCents = parseAmountToCents(input.amount);
  } catch {
    throw new ServiceError("Valor inválido. Use o formato 0,00.", 400);
  }
  if (amountCents <= 0) {
    throw new ServiceError("O valor deve ser positivo.", 400);
  }

  const { error } = await ctx.supabase.from("budgets").upsert(
    {
      household_id: ctx.householdId,
      category_id: input.categoryId,
      month: input.month,
      amount_planned_cents: amountCents,
      rollover: input.rollover ?? false,
    },
    { onConflict: "household_id,category_id,month" },
  );

  if (error) {
    throw new ServiceError("Não foi possível guardar o orçamento.", 500);
  }
}

export async function deleteBudget(ctx: ServiceContext, budgetId: string) {
  const { error } = await ctx.supabase
    .from("budgets")
    .delete()
    .eq("id", budgetId)
    .eq("household_id", ctx.householdId);

  if (error) {
    throw new ServiceError("Não foi possível eliminar o orçamento.", 500);
  }
}

// Multi-month read for the Planeamento grid — one query across the whole
// visible window instead of one listBudgetStatus call per month.
export async function listBudgetsForMonths(
  ctx: ServiceContext,
  monthKeys: string[],
): Promise<{ categoryId: string; month: string; amountCents: number; rollover: boolean }[]> {
  if (monthKeys.length === 0) return [];

  const { data, error } = await ctx.supabase
    .from("budgets")
    .select("category_id, month, amount_planned_cents, rollover")
    .eq("household_id", ctx.householdId)
    .in("month", monthKeys);

  if (error) {
    throw new ServiceError("Não foi possível obter o planeamento.", 500);
  }

  return (data ?? []).map((b) => ({
    categoryId: b.category_id,
    month: b.month,
    amountCents: b.amount_planned_cents,
    rollover: b.rollover,
  }));
}

export type PlanEntry = { categoryId: string; month: string; amount: string };

// Batch write for the Planeamento grid — the client only sends cells the
// user actually touched, each either a positive amount (upsert) or a
// blank/unparseable value (clear — deletes any existing row for that
// category+month, if one exists). A blank/garbage cell never fails the
// whole save; it's simply cleared rather than kept as a stale value.
export async function saveBudgetPlan(ctx: ServiceContext, entries: PlanEntry[]) {
  const toUpsert: { household_id: string; category_id: string; month: string; amount_planned_cents: number }[] = [];
  const toClear: { categoryId: string; month: string }[] = [];

  for (const entry of entries) {
    if (!entry.categoryId || !entry.month) continue;

    const trimmed = entry.amount.trim();
    let amountCents = 0;
    if (trimmed !== "") {
      try {
        amountCents = parseAmountToCents(trimmed);
      } catch {
        amountCents = 0;
      }
    }

    if (amountCents > 0) {
      // Deliberately omits `rollover` — Postgres applies the column default
      // (false) on insert and leaves an existing row's flag untouched on
      // update, so toggling rollover via setBudgetRollover() survives a
      // later save from this grid instead of being silently reset.
      toUpsert.push({
        household_id: ctx.householdId,
        category_id: entry.categoryId,
        month: entry.month,
        amount_planned_cents: amountCents,
      });
    } else {
      toClear.push({ categoryId: entry.categoryId, month: entry.month });
    }
  }

  if (toUpsert.length > 0) {
    const { error } = await ctx.supabase
      .from("budgets")
      .upsert(toUpsert, { onConflict: "household_id,category_id,month" });
    if (error) {
      throw new ServiceError("Não foi possível guardar o planeamento.", 500);
    }
  }

  if (toClear.length > 0) {
    const results = await Promise.all(
      toClear.map((entry) =>
        ctx.supabase
          .from("budgets")
          .delete()
          .eq("household_id", ctx.householdId)
          .eq("category_id", entry.categoryId)
          .eq("month", entry.month),
      ),
    );
    if (results.some((r) => r.error)) {
      throw new ServiceError("Não foi possível guardar o planeamento.", 500);
    }
  }
}

// Toggles rollover for a category that already has a budget row this
// month — a no-op if it doesn't, which is fine since the Acompanhar tab
// only ever renders categories with an existing row.
export async function setBudgetRollover(
  ctx: ServiceContext,
  input: { categoryId: string; month: string; rollover: boolean },
) {
  const { error } = await ctx.supabase
    .from("budgets")
    .update({ rollover: input.rollover })
    .eq("household_id", ctx.householdId)
    .eq("category_id", input.categoryId)
    .eq("month", input.month);

  if (error) {
    throw new ServiceError("Não foi possível atualizar o transporte de saldo.", 500);
  }
}
