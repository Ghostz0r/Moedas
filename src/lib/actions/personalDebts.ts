"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { parseAmountToCents } from "@/lib/format";

const DIRECTIONS = ["devemos", "devem_nos"] as const;

export async function createPersonalDebt(formData: FormData) {
  const current = await requireHousehold();
  const counterparty = String(formData.get("counterparty") ?? "").trim();
  const direction = String(formData.get("direction") ?? "");
  const rawPrincipal = String(formData.get("principal") ?? "");
  const rawRate = String(formData.get("interestRate") ?? "").trim();
  const rawMinimum = String(formData.get("minimumPayment") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!counterparty || !rawPrincipal) {
    throw new Error("Preencha quem, e o valor.");
  }
  if (!DIRECTIONS.includes(direction as (typeof DIRECTIONS)[number])) {
    throw new Error("Direção inválida.");
  }

  let principalCents: number;
  try {
    principalCents = parseAmountToCents(rawPrincipal);
  } catch {
    throw new Error("Valor inválido.");
  }
  if (principalCents <= 0) {
    throw new Error("O valor deve ser positivo.");
  }

  let interestRateBps = 0;
  if (rawRate) {
    const rate = Number.parseFloat(rawRate.replace(",", "."));
    if (Number.isNaN(rate) || rate < 0) {
      throw new Error("Taxa de juro inválida.");
    }
    interestRateBps = Math.round(rate * 100);
  }

  let minimumPaymentCents = 0;
  if (rawMinimum) {
    try {
      minimumPaymentCents = parseAmountToCents(rawMinimum);
    } catch {
      throw new Error("Pagamento mínimo inválido.");
    }
  }

  const supabase = await createClient();
  const { error } = await supabase.from("personal_debts").insert({
    household_id: current.householdId,
    counterparty,
    direction,
    principal_cents: principalCents,
    balance_cents: principalCents,
    interest_rate_bps: interestRateBps,
    minimum_payment_cents: minimumPaymentCents,
    notes,
  });

  if (error) {
    throw new Error("Não foi possível criar a dívida.");
  }

  revalidatePath("/dividas");
}

export async function recordPersonalDebtPayment(formData: FormData) {
  const current = await requireHousehold();
  const debtId = String(formData.get("debtId") ?? "");
  const rawAmount = String(formData.get("amount") ?? "");

  let amountCents: number;
  try {
    amountCents = parseAmountToCents(rawAmount);
  } catch {
    throw new Error("Valor inválido.");
  }
  if (amountCents <= 0) {
    throw new Error("O valor deve ser positivo.");
  }

  const supabase = await createClient();
  const { data: debt, error: fetchError } = await supabase
    .from("personal_debts")
    .select("balance_cents")
    .eq("id", debtId)
    .eq("household_id", current.householdId)
    .single();

  if (fetchError || !debt) {
    throw new Error("Dívida não encontrada.");
  }

  const newBalance = Math.max(0, debt.balance_cents - amountCents);
  const { error } = await supabase
    .from("personal_debts")
    .update({
      balance_cents: newBalance,
      settled_at: newBalance === 0 ? new Date().toISOString() : null,
    })
    .eq("id", debtId)
    .eq("household_id", current.householdId);

  if (error) {
    throw new Error("Não foi possível registar o pagamento.");
  }

  revalidatePath("/dividas");
}

export async function deletePersonalDebt(formData: FormData) {
  const current = await requireHousehold();
  const debtId = String(formData.get("debtId") ?? "");

  const supabase = await createClient();
  const { error } = await supabase
    .from("personal_debts")
    .delete()
    .eq("id", debtId)
    .eq("household_id", current.householdId);

  if (error) {
    throw new Error("Não foi possível eliminar a dívida.");
  }

  revalidatePath("/dividas");
}
