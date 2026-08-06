"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import * as transactionsService from "@/server/services/transactions";

// Thin FormData adapters — the actual logic lives in
// src/server/services/transactions.ts, shared with the /api/v1/transactions
// Route Handler (see the "Second API client" section of the project's
// api-mobile plan). This file's only job is: parse FormData, get a
// cookie-authenticated ctx, call the service, do the Next-specific
// housekeeping (revalidatePath). Errors thrown by the service are
// ServiceError (extends Error), so this is a drop-in for
// src/lib/runServerAction.ts's existing message-passing behavior.

export async function createTransaction(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await transactionsService.createTransaction(
    { supabase, householdId: current.householdId },
    {
      accountId: String(formData.get("accountId") ?? ""),
      categoryId: String(formData.get("categoryId") ?? "") || null,
      date: String(formData.get("date") ?? ""),
      kind: (String(formData.get("kind") ?? "expense")) as "expense" | "income",
      amount: String(formData.get("amount") ?? ""),
      description: String(formData.get("description") ?? ""),
    },
  );

  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
}

// Quick inline category reassignment from the transactions list — a plain
// FormData action (not the split-aware path in actions/splits.ts), so it
// only applies to non-split transactions; the caller is responsible for
// not rendering this control on a transaction that already has splits.
export async function updateTransactionCategory(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await transactionsService.updateTransactionCategory(
    { supabase, householdId: current.householdId },
    String(formData.get("transactionId") ?? ""),
    String(formData.get("categoryId") ?? "") || null,
  );

  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
}

export async function deleteTransaction(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await transactionsService.deleteTransaction(
    { supabase, householdId: current.householdId },
    String(formData.get("transactionId") ?? ""),
  );

  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
}
