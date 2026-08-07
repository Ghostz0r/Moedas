import "server-only";
import { parseAmountToCents } from "@/lib/format";
import { ServiceError } from "@/server/http";
import type { ServiceContext } from "@/server/services/transactions";

const DIRECTIONS = ["devemos", "devem_nos"] as const;
type Direction = (typeof DIRECTIONS)[number];

export type PersonalDebt = {
  id: string;
  counterparty: string;
  direction: Direction;
  principalCents: number;
  balanceCents: number;
  interestRateBps: number;
  minimumPaymentCents: number;
  notes: string | null;
  settledAt: string | null;
};

export async function listPersonalDebts(ctx: ServiceContext): Promise<PersonalDebt[]> {
  const { data, error } = await ctx.supabase
    .from("personal_debts")
    .select(
      "id, counterparty, direction, principal_cents, balance_cents, interest_rate_bps, minimum_payment_cents, notes, settled_at",
    )
    .eq("household_id", ctx.householdId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new ServiceError("Não foi possível obter as dívidas.", 500);
  }

  return (data ?? []).map((d) => ({
    id: d.id,
    counterparty: d.counterparty,
    direction: d.direction as Direction,
    principalCents: d.principal_cents,
    balanceCents: d.balance_cents,
    interestRateBps: d.interest_rate_bps,
    minimumPaymentCents: d.minimum_payment_cents,
    notes: d.notes,
    settledAt: d.settled_at,
  }));
}

export type CreatePersonalDebtInput = {
  counterparty: string;
  direction: string;
  principal: string;
  interestRate?: string | null;
  minimumPayment?: string | null;
  notes?: string | null;
};

export async function createPersonalDebt(ctx: ServiceContext, input: CreatePersonalDebtInput) {
  const counterparty = input.counterparty.trim();
  if (!counterparty || !input.principal) {
    throw new ServiceError("Preencha quem, e o valor.", 400);
  }
  if (!DIRECTIONS.includes(input.direction as Direction)) {
    throw new ServiceError("Direção inválida.", 400);
  }

  let principalCents: number;
  try {
    principalCents = parseAmountToCents(input.principal);
  } catch {
    throw new ServiceError("Valor inválido.", 400);
  }
  if (principalCents <= 0) {
    throw new ServiceError("O valor deve ser positivo.", 400);
  }

  let interestRateBps = 0;
  const rawRate = input.interestRate?.trim();
  if (rawRate) {
    const rate = Number.parseFloat(rawRate.replace(",", "."));
    if (Number.isNaN(rate) || rate < 0) {
      throw new ServiceError("Taxa de juro inválida.", 400);
    }
    interestRateBps = Math.round(rate * 100);
  }

  let minimumPaymentCents = 0;
  const rawMinimum = input.minimumPayment?.trim();
  if (rawMinimum) {
    try {
      minimumPaymentCents = parseAmountToCents(rawMinimum);
    } catch {
      throw new ServiceError("Pagamento mínimo inválido.", 400);
    }
  }

  const { error } = await ctx.supabase.from("personal_debts").insert({
    household_id: ctx.householdId,
    counterparty,
    direction: input.direction,
    principal_cents: principalCents,
    balance_cents: principalCents,
    interest_rate_bps: interestRateBps,
    minimum_payment_cents: minimumPaymentCents,
    notes: input.notes?.trim() || null,
  });

  if (error) {
    throw new ServiceError("Não foi possível criar a dívida.", 500);
  }
}

export async function recordPersonalDebtPayment(ctx: ServiceContext, debtId: string, rawAmount: string) {
  let amountCents: number;
  try {
    amountCents = parseAmountToCents(rawAmount);
  } catch {
    throw new ServiceError("Valor inválido.", 400);
  }
  if (amountCents <= 0) {
    throw new ServiceError("O valor deve ser positivo.", 400);
  }

  const { data: debt, error: fetchError } = await ctx.supabase
    .from("personal_debts")
    .select("balance_cents")
    .eq("id", debtId)
    .eq("household_id", ctx.householdId)
    .single();

  if (fetchError || !debt) {
    throw new ServiceError("Dívida não encontrada.", 404);
  }

  const newBalance = Math.max(0, debt.balance_cents - amountCents);
  const { error } = await ctx.supabase
    .from("personal_debts")
    .update({
      balance_cents: newBalance,
      settled_at: newBalance === 0 ? new Date().toISOString() : null,
    })
    .eq("id", debtId)
    .eq("household_id", ctx.householdId);

  if (error) {
    throw new ServiceError("Não foi possível registar o pagamento.", 500);
  }
}

export async function deletePersonalDebt(ctx: ServiceContext, debtId: string) {
  const { error } = await ctx.supabase
    .from("personal_debts")
    .delete()
    .eq("id", debtId)
    .eq("household_id", ctx.householdId);

  if (error) {
    throw new ServiceError("Não foi possível eliminar a dívida.", 500);
  }
}
