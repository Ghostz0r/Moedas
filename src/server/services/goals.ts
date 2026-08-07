import "server-only";
import { parseAmountToCents } from "@/lib/format";
import { ServiceError } from "@/server/http";
import type { ServiceContext } from "@/server/services/transactions";

export type Goal = {
  id: string;
  name: string;
  targetAmountCents: number;
  currentAmountCents: number;
  targetDate: string | null;
};

export async function listGoals(ctx: ServiceContext): Promise<Goal[]> {
  const { data, error } = await ctx.supabase
    .from("savings_goals")
    .select("id, name, target_amount_cents, current_amount_cents, target_date")
    .eq("household_id", ctx.householdId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new ServiceError("Não foi possível obter os objetivos.", 500);
  }

  return (data ?? []).map((g) => ({
    id: g.id,
    name: g.name,
    targetAmountCents: g.target_amount_cents,
    currentAmountCents: g.current_amount_cents,
    targetDate: g.target_date,
  }));
}

export async function createGoal(
  ctx: ServiceContext,
  input: { name: string; targetAmount: string; targetDate?: string | null },
) {
  if (!input.name.trim() || !input.targetAmount) {
    throw new ServiceError("Preencha o nome e o valor alvo.", 400);
  }

  let targetAmountCents: number;
  try {
    targetAmountCents = parseAmountToCents(input.targetAmount);
  } catch {
    throw new ServiceError("Valor inválido.", 400);
  }
  if (targetAmountCents <= 0) {
    throw new ServiceError("O valor alvo deve ser positivo.", 400);
  }

  const { error } = await ctx.supabase.from("savings_goals").insert({
    household_id: ctx.householdId,
    name: input.name.trim(),
    target_amount_cents: targetAmountCents,
    target_date: input.targetDate || null,
  });

  if (error) {
    throw new ServiceError("Não foi possível criar o objetivo.", 500);
  }
}

export async function addContribution(ctx: ServiceContext, goalId: string, rawAmount: string) {
  let amountCents: number;
  try {
    amountCents = parseAmountToCents(rawAmount);
  } catch {
    throw new ServiceError("Valor inválido.", 400);
  }
  if (amountCents === 0) {
    throw new ServiceError("O valor não pode ser zero.", 400);
  }

  const { data: goal, error: fetchError } = await ctx.supabase
    .from("savings_goals")
    .select("current_amount_cents")
    .eq("id", goalId)
    .eq("household_id", ctx.householdId)
    .single();

  if (fetchError || !goal) {
    throw new ServiceError("Objetivo não encontrado.", 404);
  }

  const { error } = await ctx.supabase
    .from("savings_goals")
    .update({ current_amount_cents: Math.max(0, goal.current_amount_cents + amountCents) })
    .eq("id", goalId)
    .eq("household_id", ctx.householdId);

  if (error) {
    throw new ServiceError("Não foi possível registar a contribuição.", 500);
  }
}

export async function deleteGoal(ctx: ServiceContext, goalId: string) {
  const { error } = await ctx.supabase
    .from("savings_goals")
    .delete()
    .eq("id", goalId)
    .eq("household_id", ctx.householdId);

  if (error) {
    throw new ServiceError("Não foi possível eliminar o objetivo.", 500);
  }
}
