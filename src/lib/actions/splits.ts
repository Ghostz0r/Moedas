"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";

export type SplitInput = { categoryId: string; amountCents: number };

// Split amounts must sum to the transaction's total (same sign convention —
// callers pass positive magnitudes, this applies the parent's sign).
export async function setTransactionSplits(transactionId: string, splits: SplitInput[]) {
  const current = await requireHousehold();

  if (splits.length < 2) {
    throw new Error("Uma divisão precisa de pelo menos duas categorias.");
  }
  if (splits.some((s) => !s.categoryId || s.amountCents <= 0)) {
    throw new Error("Todas as linhas precisam de categoria e valor.");
  }

  const supabase = await createClient();
  const { data: transaction, error: txError } = await supabase
    .from("transactions")
    .select("id, amount_cents")
    .eq("id", transactionId)
    .eq("household_id", current.householdId)
    .single();

  if (txError || !transaction) {
    throw new Error("Transação não encontrada.");
  }

  const sign = transaction.amount_cents < 0 ? -1 : 1;
  const totalMagnitude = Math.abs(transaction.amount_cents);
  const splitMagnitude = splits.reduce((sum, s) => sum + s.amountCents, 0);

  if (splitMagnitude !== totalMagnitude) {
    throw new Error(
      `A soma das divisões (${(splitMagnitude / 100).toFixed(2)} €) tem de ser igual ao valor da transação (${(totalMagnitude / 100).toFixed(2)} €).`,
    );
  }

  await supabase.from("transaction_splits").delete().eq("transaction_id", transactionId);

  const { error: insertError } = await supabase.from("transaction_splits").insert(
    splits.map((s) => ({
      household_id: current.householdId,
      transaction_id: transactionId,
      category_id: s.categoryId,
      amount_cents: s.amountCents * sign,
    })),
  );

  if (insertError) {
    throw new Error("Não foi possível guardar a divisão.");
  }

  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
  revalidatePath("/orcamentos");
}

export async function clearTransactionSplits(formData: FormData) {
  const current = await requireHousehold();
  const transactionId = String(formData.get("transactionId") ?? "");

  const supabase = await createClient();
  const { data: transaction } = await supabase
    .from("transactions")
    .select("id")
    .eq("id", transactionId)
    .eq("household_id", current.householdId)
    .single();

  if (!transaction) {
    throw new Error("Transação não encontrada.");
  }

  await supabase.from("transaction_splits").delete().eq("transaction_id", transactionId);

  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
  revalidatePath("/orcamentos");
}
