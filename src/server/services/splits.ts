import "server-only";
import { ServiceError } from "@/server/http";
import type { ServiceContext } from "@/server/services/transactions";

export type SplitInput = { categoryId: string; amountCents: number };

// Split amounts must sum to the transaction's total (same sign convention —
// callers pass positive magnitudes, this applies the parent's sign).
export async function setTransactionSplits(ctx: ServiceContext, transactionId: string, splits: SplitInput[]) {
  if (splits.length < 2) {
    throw new ServiceError("Uma divisão precisa de pelo menos duas categorias.", 400);
  }
  if (splits.some((s) => !s.categoryId || s.amountCents <= 0)) {
    throw new ServiceError("Todas as linhas precisam de categoria e valor.", 400);
  }

  const { data: transaction, error: txError } = await ctx.supabase
    .from("transactions")
    .select("id, amount_cents")
    .eq("id", transactionId)
    .eq("household_id", ctx.householdId)
    .single();

  if (txError || !transaction) {
    throw new ServiceError("Transação não encontrada.", 404);
  }

  const sign = transaction.amount_cents < 0 ? -1 : 1;
  const totalMagnitude = Math.abs(transaction.amount_cents);
  const splitMagnitude = splits.reduce((sum, s) => sum + s.amountCents, 0);

  if (splitMagnitude !== totalMagnitude) {
    throw new ServiceError(
      `A soma das divisões (${(splitMagnitude / 100).toFixed(2)} €) tem de ser igual ao valor da transação (${(totalMagnitude / 100).toFixed(2)} €).`,
      400,
    );
  }

  await ctx.supabase.from("transaction_splits").delete().eq("transaction_id", transactionId);

  const { error: insertError } = await ctx.supabase.from("transaction_splits").insert(
    splits.map((s) => ({
      household_id: ctx.householdId,
      transaction_id: transactionId,
      category_id: s.categoryId,
      amount_cents: s.amountCents * sign,
    })),
  );

  if (insertError) {
    throw new ServiceError("Não foi possível guardar a divisão.", 500);
  }
}

export async function clearTransactionSplits(ctx: ServiceContext, transactionId: string) {
  const { data: transaction } = await ctx.supabase
    .from("transactions")
    .select("id")
    .eq("id", transactionId)
    .eq("household_id", ctx.householdId)
    .single();

  if (!transaction) {
    throw new ServiceError("Transação não encontrada.", 404);
  }

  await ctx.supabase.from("transaction_splits").delete().eq("transaction_id", transactionId);
}
