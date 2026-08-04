"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { matchCategoryRule, type CategoryRule } from "@/lib/categoryRules";
import {
  startAuthorization,
  exchangeCode,
  getSession,
  getAccountDetails,
  getBalances,
  getTransactions,
  type EnablebankingAccountSummary,
  type EnablebankingTransaction,
} from "@/lib/enablebanking/client";
import { reconcileOpeningBalance } from "@/lib/balanceReconcile";

const CONSENT_DAYS = 90;
const DEFAULT_HISTORY_DAYS = 90;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultDateFrom(): string {
  return new Date(Date.now() - DEFAULT_HISTORY_DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// Both fields are optional and independently validated: an invalid/missing
// "from" falls back to the default 90-day window, an invalid/missing "to"
// is simply omitted (Enable Banking then defaults to "up to now"). A "from"
// after "to" is treated as if "to" weren't given at all, rather than
// rejecting the whole sync outright — the range is just clamped to
// something sane instead of erroring on a likely fat-fingered date.
function parseDateRange(formData: FormData): { dateFrom: string; dateTo?: string } {
  const rawFrom = String(formData.get("dateFrom") ?? "");
  const rawTo = String(formData.get("dateTo") ?? "");

  const dateFrom = ISO_DATE_RE.test(rawFrom) && rawFrom <= todayIso() ? rawFrom : defaultDateFrom();
  const dateTo = ISO_DATE_RE.test(rawTo) && rawTo <= todayIso() && rawTo >= dateFrom ? rawTo : undefined;

  return { dateFrom, dateTo };
}

// Booked/closing balance reconciles correctly against SUM(transactions),
// since the transactions endpoint only returns booked (status: "BOOK")
// entries — an "available"/interim balance can include holds that aren't
// in that list yet, which would throw the reconciliation off. Falls back
// to whatever's first if the bank doesn't label one as booked.
function pickBookedBalance(balances: { balance_type: string; balance_amount: { amount: string } }[]) {
  const booked = balances.find((b) => /CLBD|booked|BOOK/i.test(b.balance_type));
  return booked ?? balances[0];
}

export async function startBankConnection(formData: FormData) {
  const current = await requireHousehold();
  const aspspName = String(formData.get("aspspName") ?? "");
  const aspspCountry = String(formData.get("aspspCountry") ?? "PT");
  const { dateFrom, dateTo } = parseDateRange(formData);

  if (!aspspName) {
    throw new Error("Selecione um banco.");
  }

  const supabase = await createClient();
  const { data: connection, error } = await supabase
    .from("bank_connections")
    .insert({
      household_id: current.householdId,
      provider: "enablebanking",
      institution_id: aspspName,
      status: "pending",
      pending_sync_date_from: dateFrom,
      pending_sync_date_to: dateTo ?? null,
    })
    .select("id")
    .single();

  if (error || !connection) {
    throw new Error("Não foi possível iniciar a ligação bancária.");
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const validUntil = new Date(
    Date.now() + CONSENT_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();

  const { url } = await startAuthorization({
    aspsp: { name: aspspName, country: aspspCountry },
    redirectUrl: `${siteUrl}/api/bank/callback`,
    state: connection.id,
    validUntil,
  });

  redirect(url);
}

function mapTransaction(
  householdId: string,
  accountId: string,
  tx: EnablebankingTransaction,
  rules: CategoryRule[],
) {
  const date = tx.booking_date ?? tx.transaction_date ?? tx.value_date;
  if (!date) return null;

  const amountAbs = Math.round(Number.parseFloat(tx.transaction_amount.amount) * 100);
  const amountCents = tx.credit_debit_indicator === "DBIT" ? -amountAbs : amountAbs;
  const description = tx.remittance_information?.join(" ") ?? null;
  const externalId = tx.entry_reference ?? tx.transaction_id;
  if (!externalId) return null;

  return {
    household_id: householdId,
    account_id: accountId,
    category_id: matchCategoryRule(description, rules),
    date,
    amount_cents: amountCents,
    currency: tx.transaction_amount.currency,
    description,
    raw_description: description,
    source: "sync" as const,
    external_transaction_id: externalId,
  };
}

async function upsertAccountsAndTransactions(
  householdId: string,
  bankConnectionId: string,
  accounts: EnablebankingAccountSummary[],
  dateFrom: string,
  dateTo?: string,
) {
  const supabase = await createClient();

  const { data: ruleRows } = await supabase
    .from("category_rules")
    .select("pattern, match_type, category_id")
    .eq("household_id", householdId)
    .order("created_at", { ascending: true });
  const rules: CategoryRule[] = (ruleRows ?? []).map((r) => ({
    pattern: r.pattern,
    matchType: r.match_type as CategoryRule["matchType"],
    categoryId: r.category_id,
  }));

  for (const account of accounts) {
    const details = await getAccountDetails(account.uid);

    const { data: localAccount, error: accountError } = await supabase
      .from("accounts")
      .upsert(
        {
          household_id: householdId,
          bank_connection_id: bankConnectionId,
          name: details.name ?? "Conta sincronizada",
          type: "checking",
          currency: details.currency,
          source: "enablebanking",
          external_account_id: account.identification_hash,
        },
        { onConflict: "household_id,external_account_id" },
      )
      .select("id")
      .single();

    if (accountError || !localAccount) continue;

    const transactions = await getTransactions(account.uid, dateFrom, dateTo);

    const rows = transactions
      .map((tx) => mapTransaction(householdId, localAccount.id, tx, rules))
      .filter((row): row is NonNullable<typeof row> => row !== null);

    if (rows.length > 0) {
      const { error: txError } = await supabase
        .from("transactions")
        .upsert(rows, {
          onConflict: "account_id,external_transaction_id",
          ignoreDuplicates: true,
        });
      if (txError) {
        throw new Error(`Falha ao guardar transações sincronizadas: ${txError.message}`);
      }
    }

    // Anchor the account's balance to the bank's real figure — see
    // src/lib/balanceReconcile.ts. A failure here shouldn't fail the whole
    // sync (the transactions themselves are already saved); most likely
    // cause is the same daily rate limit that applies to the other
    // endpoints, and the account keeps whatever opening balance it had.
    try {
      const balances = await getBalances(account.uid);
      const booked = pickBookedBalance(balances);
      if (booked) {
        const balanceCents = Math.round(Number.parseFloat(booked.balance_amount.amount) * 100);
        await reconcileOpeningBalance(supabase, localAccount.id, balanceCents);
      }
    } catch (err) {
      console.error(`Enable Banking: failed to reconcile balance for account ${account.uid}:`, err);
    }
  }
}

// Called from the /api/bank/callback route handler after the bank redirects back.
export async function handleAuthorizationCallback(
  bankConnectionId: string,
  code: string,
) {
  const current = await requireHousehold();
  const supabase = await createClient();

  const { data: connection } = await supabase
    .from("bank_connections")
    .select("id, household_id, pending_sync_date_from, pending_sync_date_to")
    .eq("id", bankConnectionId)
    .eq("household_id", current.householdId)
    .single();

  if (!connection) {
    throw new Error("Ligação bancária desconhecida.");
  }

  const session = await exchangeCode(code);

  await supabase
    .from("bank_connections")
    .update({
      status: "active",
      session_id: session.session_id,
      consent_expires_at: session.access.valid_until,
    })
    .eq("id", bankConnectionId);

  await upsertAccountsAndTransactions(
    current.householdId,
    bankConnectionId,
    session.accounts_data,
    connection.pending_sync_date_from ?? defaultDateFrom(),
    connection.pending_sync_date_to ?? undefined,
  );

  await supabase
    .from("bank_connections")
    .update({ last_synced_at: new Date().toISOString(), last_sync_type: "manual" })
    .eq("id", bankConnectionId);

  revalidatePath("/definicoes/ligacoes-bancarias");
  revalidatePath("/contas");
  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
}

export async function syncBankConnection(formData: FormData) {
  const current = await requireHousehold();
  const bankConnectionId = String(formData.get("bankConnectionId") ?? "");

  const supabase = await createClient();
  const { data: connection } = await supabase
    .from("bank_connections")
    .select("id, session_id, household_id")
    .eq("id", bankConnectionId)
    .eq("household_id", current.householdId)
    .single();

  if (!connection?.session_id) {
    throw new Error("Ligação bancária inválida ou não autorizada.");
  }

  // Each sync's range is ad-hoc — not remembered as a connection-level
  // default, unlike the initial connect's pending_sync_date_from/to (which
  // exists only to survive the OAuth redirect round-trip, not as an
  // ongoing preference).
  const { dateFrom, dateTo } = parseDateRange(formData);

  const session = await getSession(connection.session_id);
  await upsertAccountsAndTransactions(current.householdId, bankConnectionId, session.accounts_data, dateFrom, dateTo);

  await supabase
    .from("bank_connections")
    .update({ last_synced_at: new Date().toISOString(), last_sync_type: "manual" })
    .eq("id", bankConnectionId);

  revalidatePath("/definicoes/ligacoes-bancarias");
  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
}

// Removes the connection itself (pending or active) — its accounts are kept
// (schema unlinks them via `on delete set null`), so past synced history
// isn't lost, but automatic sync stops until the bank is reconnected. To
// delete the account + its transactions entirely, use "Eliminar" on /contas.
export async function deleteBankConnection(formData: FormData) {
  const current = await requireHousehold();
  const bankConnectionId = String(formData.get("bankConnectionId") ?? "");

  const supabase = await createClient();
  const { error } = await supabase
    .from("bank_connections")
    .delete()
    .eq("id", bankConnectionId)
    .eq("household_id", current.householdId);

  if (error) {
    throw new Error("Não foi possível remover a ligação bancária.");
  }

  revalidatePath("/definicoes/ligacoes-bancarias");
  revalidatePath("/contas");
}
