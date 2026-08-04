"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { parseAmountToCents } from "@/lib/format";

export async function createTransaction(formData: FormData) {
  const current = await requireHousehold();

  const accountId = String(formData.get("accountId") ?? "");
  const categoryId = String(formData.get("categoryId") ?? "") || null;
  const date = String(formData.get("date") ?? "");
  const kind = String(formData.get("kind") ?? "expense"); // "expense" | "income"
  const rawAmount = String(formData.get("amount") ?? "");
  const description = String(formData.get("description") ?? "").trim() || null;

  if (!accountId || !date || !rawAmount) {
    throw new Error("Preencha conta, data e valor.");
  }

  let amountCents: number;
  try {
    amountCents = parseAmountToCents(rawAmount);
  } catch {
    throw new Error("Valor inválido. Use o formato 0,00.");
  }

  if (amountCents <= 0) {
    throw new Error("O valor deve ser positivo.");
  }

  if (kind === "expense") {
    amountCents = -amountCents;
  }

  const supabase = await createClient();
  const { error } = await supabase.from("transactions").insert({
    household_id: current.householdId,
    account_id: accountId,
    category_id: categoryId,
    date,
    amount_cents: amountCents,
    description,
    source: "manual",
  });

  if (error) {
    throw new Error("Não foi possível registar a transação.");
  }

  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
}

// Quick inline category reassignment from the transactions list — a plain
// FormData action (not the split-aware path in actions/splits.ts), so it
// only applies to non-split transactions; the caller is responsible for
// not rendering this control on a transaction that already has splits.
export async function updateTransactionCategory(formData: FormData) {
  const current = await requireHousehold();
  const transactionId = String(formData.get("transactionId") ?? "");
  const categoryId = String(formData.get("categoryId") ?? "") || null;

  if (!transactionId) {
    throw new Error("Transação em falta.");
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("transactions")
    .update({ category_id: categoryId })
    .eq("id", transactionId)
    .eq("household_id", current.householdId);

  if (error) {
    throw new Error("Não foi possível atualizar a categoria.");
  }

  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
}

export async function deleteTransaction(formData: FormData) {
  const current = await requireHousehold();
  const transactionId = String(formData.get("transactionId") ?? "");

  const supabase = await createClient();
  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", transactionId)
    .eq("household_id", current.householdId);

  if (error) {
    throw new Error("Não foi possível eliminar a transação.");
  }

  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
}
