"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { ACCOUNT_TYPES } from "@/lib/accountTypes";
import { parseAmountToCents } from "@/lib/format";
import * as accountsService from "@/server/services/accounts";

// Thin FormData adapters — see src/lib/actions/transactions.ts for the
// pattern this mirrors. Logic lives in src/server/services/accounts.ts,
// shared with the /api/v1/accounts Route Handler.

export async function createAccount(formData: FormData) {
  const current = await requireHousehold();
  const type = String(formData.get("type") ?? "");

  if (!ACCOUNT_TYPES.includes(type as (typeof ACCOUNT_TYPES)[number])) {
    throw new Error("Tipo de conta inválido.");
  }

  const supabase = await createClient();
  await accountsService.createAccount(
    { supabase, householdId: current.householdId },
    { name: String(formData.get("name") ?? ""), type },
  );

  revalidatePath("/contas");
}

// Sets the interest rate / minimum payment a debt-payoff plan needs.
export async function setDebtInfo(formData: FormData) {
  const current = await requireHousehold();
  const accountId = String(formData.get("accountId") ?? "");
  const rawRate = String(formData.get("interestRate") ?? "").trim();
  const rawMinimum = String(formData.get("minimumPayment") ?? "").trim();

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
  await accountsService.setDebtInfo(
    { supabase, householdId: current.householdId },
    accountId,
    { interestRateBps, minimumPaymentCents },
  );

  revalidatePath("/dividas");
  revalidatePath("/contas");
}

export async function wipeAccountTransactions(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await accountsService.wipeAccountTransactions(
    { supabase, householdId: current.householdId },
    String(formData.get("accountId") ?? ""),
  );

  revalidatePath("/contas");
  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
}

export async function deleteAccount(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await accountsService.deleteAccount(
    { supabase, householdId: current.householdId },
    String(formData.get("accountId") ?? ""),
  );

  revalidatePath("/contas");
}
