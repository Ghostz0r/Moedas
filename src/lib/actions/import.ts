"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { matchCategoryRule, type CategoryRule } from "@/lib/categoryRules";
import { reconcileOpeningBalance } from "@/lib/balanceReconcile";

export type ParsedImportRow = {
  date: string; // ISO yyyy-mm-dd
  description: string;
  amountCents: number; // signed: negative = despesa, positive = receita
  // Running/closing balance as of this row, if the statement includes one
  // (common in PT bank exports — "Saldo contabilístico"/"Saldo disponível").
  // Optional column mapping in the import UI; when present, the most
  // recent row's value re-anchors the account's opening balance the same
  // way an Enable Banking sync does — see src/lib/balanceReconcile.ts.
  balanceCents?: number;
};

// Synthetic dedupe key: CSV/OFX exports rarely carry a stable bank transaction
// id, so re-importing the same file (or an overlapping date range) must not
// create duplicates. Same date+amount+description on the same account is
// treated as the same transaction — good enough for a personal statement.
function syntheticExternalId(accountId: string, row: ParsedImportRow): string {
  const raw = `${accountId}|${row.date}|${row.amountCents}|${row.description}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (Math.imul(31, hash) + raw.charCodeAt(i)) | 0;
  }
  return `csv-${(hash >>> 0).toString(36)}`;
}

export async function importTransactions(
  accountId: string,
  fileName: string,
  rows: ParsedImportRow[],
) {
  const current = await requireHousehold();

  if (!accountId || rows.length === 0) {
    throw new Error("Nada para importar.");
  }

  const supabase = await createClient();

  const { data: ruleRows } = await supabase
    .from("category_rules")
    .select("pattern, match_type, category_id")
    .eq("household_id", current.householdId)
    .order("created_at", { ascending: true });
  const rules: CategoryRule[] = (ruleRows ?? []).map((r) => ({
    pattern: r.pattern,
    matchType: r.match_type as CategoryRule["matchType"],
    categoryId: r.category_id,
  }));

  const { data: batch, error: batchError } = await supabase
    .from("import_batches")
    .insert({
      household_id: current.householdId,
      account_id: accountId,
      source: "csv",
      file_name: fileName,
      imported_by: current.userId,
    })
    .select("id")
    .single();

  if (batchError || !batch) {
    throw new Error("Não foi possível registar a importação.");
  }

  const toInsert = rows.map((row) => ({
    household_id: current.householdId,
    account_id: accountId,
    category_id: matchCategoryRule(row.description, rules),
    date: row.date,
    amount_cents: row.amountCents,
    description: row.description || null,
    raw_description: row.description || null,
    source: "import" as const,
    external_transaction_id: syntheticExternalId(accountId, row),
    import_batch_id: batch.id,
  }));

  const { error: insertError, count } = await supabase
    .from("transactions")
    .upsert(toInsert, {
      onConflict: "account_id,external_transaction_id",
      ignoreDuplicates: true,
      count: "exact",
    });

  if (insertError) {
    throw new Error("Não foi possível importar as transações.");
  }

  const rowsWithBalance = rows.filter((r) => r.balanceCents !== undefined);
  let balanceReconciled = false;
  if (rowsWithBalance.length > 0) {
    const mostRecent = rowsWithBalance.reduce((a, b) => (a.date >= b.date ? a : b));
    await reconcileOpeningBalance(supabase, accountId, mostRecent.balanceCents!);
    balanceReconciled = true;
  }

  revalidatePath("/transacoes");
  revalidatePath("/contas");
  revalidatePath("/dashboard");

  return { imported: count ?? toInsert.length, total: rows.length, balanceReconciled };
}
