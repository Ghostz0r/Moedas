"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { ACCOUNT_TYPES } from "@/lib/accountTypes";
import { parseAmountToCents } from "@/lib/format";

export async function createAccount(formData: FormData) {
  const current = await requireHousehold();
  const name = String(formData.get("name") ?? "").trim();
  const type = String(formData.get("type") ?? "");

  if (!name) {
    throw new Error("Nome da conta em falta.");
  }
  if (!ACCOUNT_TYPES.includes(type as (typeof ACCOUNT_TYPES)[number])) {
    throw new Error("Tipo de conta inválido.");
  }

  const supabase = await createClient();
  const { error } = await supabase.from("accounts").insert({
    household_id: current.householdId,
    name,
    type,
    source: "manual",
  });

  if (error) {
    throw new Error("Não foi possível criar a conta.");
  }

  revalidatePath("/contas");
}

// Sets the interest rate / minimum payment a debt-payoff plan needs. Only
// meaningful for credit_card/loan accounts, but not enforced at the DB
// level — nothing breaks if it's set on another type, it's just unused.
export async function setDebtInfo(formData: FormData) {
  const current = await requireHousehold();
  const accountId = String(formData.get("accountId") ?? "");
  const rawRate = String(formData.get("interestRate") ?? "").trim();
  const rawMinimum = String(formData.get("minimumPayment") ?? "").trim();

  if (!accountId) {
    throw new Error("Conta em falta.");
  }

  let interestRateBps: number | null = null;
  if (rawRate) {
    const rate = Number.parseFloat(rawRate.replace(",", "."));
    if (Number.isNaN(rate) || rate < 0) {
      throw new Error("Taxa de juro inválida.");
    }
    interestRateBps = Math.round(rate * 100);
  }

  let minimumPaymentCents: number | null = null;
  if (rawMinimum) {
    try {
      minimumPaymentCents = parseAmountToCents(rawMinimum);
    } catch {
      throw new Error("Pagamento mínimo inválido.");
    }
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("accounts")
    .update({ interest_rate_bps: interestRateBps, minimum_payment_cents: minimumPaymentCents })
    .eq("id", accountId)
    .eq("household_id", current.householdId);

  if (error) {
    throw new Error("Não foi possível guardar os dados da dívida.");
  }

  revalidatePath("/dividas");
  revalidatePath("/contas");
}

// Clears an account's transaction history without deleting the account
// itself — keeps its name, type, and (if synced) bank connection link
// intact, so Enable Banking sync or a fresh CSV import can start clean
// after a botched import/dedup mismatch, instead of having to recreate
// the account from scratch.
export async function wipeAccountTransactions(formData: FormData) {
  const current = await requireHousehold();
  const accountId = String(formData.get("accountId") ?? "");

  const supabase = await createClient();
  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("account_id", accountId)
    .eq("household_id", current.householdId);

  if (error) {
    throw new Error("Não foi possível limpar o histórico de transações.");
  }

  revalidatePath("/contas");
  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
}

export async function deleteAccount(formData: FormData) {
  const current = await requireHousehold();
  const accountId = String(formData.get("accountId") ?? "");

  const supabase = await createClient();
  const { error } = await supabase
    .from("accounts")
    .delete()
    .eq("id", accountId)
    .eq("household_id", current.householdId);

  if (error) {
    throw new Error(
      "Não foi possível eliminar a conta. Verifique se não tem transações associadas.",
    );
  }

  revalidatePath("/contas");
}
