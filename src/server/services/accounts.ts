import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ServiceError } from "@/server/http";
import type { ServiceContext } from "@/server/services/transactions";

export type AccountWithBalance = {
  id: string;
  name: string;
  type: string;
  currency: string;
  source: string;
  balanceCents: number;
  sortOrder: number;
  bankConnectionStatus: string | null;
  lastSyncedAt: string | null;
};

// Centralizes the balance calc previously duplicated separately in
// contas/page.tsx and dashboard/page.tsx (CLAUDE.md gotcha #7): balance is
// opening_balance_cents (anchored to a known-good real balance, reconciled
// after Enable Banking syncs / balance-aware CSV imports — see
// src/lib/balanceReconcile.ts) plus whatever transaction history is
// actually on file. Never SUM(transactions) alone — sync/import history is
// routinely partial.
export async function listAccountsWithBalances(ctx: ServiceContext): Promise<AccountWithBalance[]> {
  const [{ data: accounts, error: accountsError }, { data: transactions, error: txError }] = await Promise.all([
    ctx.supabase
      .from("accounts")
      .select("id, name, type, currency, source, opening_balance_cents, sort_order, bank_connections(status, last_synced_at)")
      .eq("household_id", ctx.householdId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    ctx.supabase
      .from("transactions")
      .select("account_id, amount_cents")
      .eq("household_id", ctx.householdId),
  ]);

  if (accountsError || txError) {
    throw new ServiceError("Não foi possível obter as contas.", 500);
  }

  const balanceByAccount = new Map<string, number>();
  for (const account of accounts ?? []) {
    balanceByAccount.set(account.id, account.opening_balance_cents);
  }
  for (const tx of transactions ?? []) {
    balanceByAccount.set(tx.account_id, (balanceByAccount.get(tx.account_id) ?? 0) + tx.amount_cents);
  }

  return (accounts ?? []).map((account) => {
    const connection = Array.isArray(account.bank_connections) ? account.bank_connections[0] : account.bank_connections;
    return {
      id: account.id,
      name: account.name,
      type: account.type,
      currency: account.currency,
      source: account.source,
      balanceCents: balanceByAccount.get(account.id) ?? 0,
      sortOrder: account.sort_order,
      bankConnectionStatus: connection?.status ?? null,
      lastSyncedAt: connection?.last_synced_at ?? null,
    };
  });
}

// Persists a new drag-and-drop order from the mobile Accounts screen.
// Ids not belonging to this household simply match zero rows (still scoped
// by household_id) rather than erroring — same posture as the rest of this
// file's update/delete calls.
export async function reorderAccounts(ctx: { supabase: SupabaseClient; householdId: string }, orderedIds: string[]) {
  if (orderedIds.length === 0) return;

  const results = await Promise.all(
    orderedIds.map((id, index) =>
      ctx.supabase.from("accounts").update({ sort_order: index }).eq("id", id).eq("household_id", ctx.householdId),
    ),
  );

  if (results.some((r) => r.error)) {
    throw new ServiceError("Não foi possível reordenar as contas.", 500);
  }
}

export async function createAccount(
  ctx: { supabase: SupabaseClient; householdId: string },
  input: { name: string; type: string },
) {
  if (!input.name.trim()) {
    throw new ServiceError("Nome da conta em falta.", 400);
  }

  const { error } = await ctx.supabase.from("accounts").insert({
    household_id: ctx.householdId,
    name: input.name.trim(),
    type: input.type,
    source: "manual",
  });

  if (error) {
    throw new ServiceError("Não foi possível criar a conta.", 500);
  }
}

// Only meaningful for credit_card/loan accounts, but not enforced at the DB
// level — nothing breaks if it's set on another type, it's just unused.
export async function setDebtInfo(
  ctx: { supabase: SupabaseClient; householdId: string },
  accountId: string,
  input: { interestRateBps: number | null; minimumPaymentCents: number | null },
) {
  if (!accountId) {
    throw new ServiceError("Conta em falta.", 400);
  }

  const { error } = await ctx.supabase
    .from("accounts")
    .update({ interest_rate_bps: input.interestRateBps, minimum_payment_cents: input.minimumPaymentCents })
    .eq("id", accountId)
    .eq("household_id", ctx.householdId);

  if (error) {
    throw new ServiceError("Não foi possível guardar os dados da dívida.", 500);
  }
}

// Clears an account's transaction history without deleting the account
// itself — keeps its name, type, and (if synced) bank connection link
// intact, so Enable Banking sync or a fresh CSV import can start clean
// after a botched import/dedup mismatch, instead of having to recreate
// the account from scratch.
export async function wipeAccountTransactions(
  ctx: { supabase: SupabaseClient; householdId: string },
  accountId: string,
) {
  const { error } = await ctx.supabase
    .from("transactions")
    .delete()
    .eq("account_id", accountId)
    .eq("household_id", ctx.householdId);

  if (error) {
    throw new ServiceError("Não foi possível limpar o histórico de transações.", 500);
  }
}

export async function deleteAccount(ctx: { supabase: SupabaseClient; householdId: string }, accountId: string) {
  const { error } = await ctx.supabase
    .from("accounts")
    .delete()
    .eq("id", accountId)
    .eq("household_id", ctx.householdId);

  if (error) {
    throw new ServiceError(
      "Não foi possível eliminar a conta. Verifique se não tem transações associadas.",
      500,
    );
  }
}
