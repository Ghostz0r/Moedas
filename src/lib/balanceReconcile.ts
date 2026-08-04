import type { createClient } from "@/lib/supabase/server";

// Every balance display in the app is opening_balance_cents +
// SUM(transactions.amount_cents) for the account — see the migration that
// added the column for why a pure transaction sum isn't enough (Enable
// Banking sync and CSV imports are both routinely partial history, not the
// account's full lifetime). Call this after any sync/import that has a
// trustworthy "real" balance as of the most recent known transaction, to
// re-anchor opening_balance_cents so the running total stays correct
// regardless of how much history is actually on file.
export async function reconcileOpeningBalance(
  supabase: Awaited<ReturnType<typeof createClient>>,
  accountId: string,
  knownBalanceCents: number,
): Promise<void> {
  const { data } = await supabase.from("transactions").select("amount_cents").eq("account_id", accountId);
  const transactionSum = (data ?? []).reduce((sum, row) => sum + row.amount_cents, 0);
  await supabase
    .from("accounts")
    .update({ opening_balance_cents: knownBalanceCents - transactionSum })
    .eq("id", accountId);
}
