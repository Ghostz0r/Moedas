"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import * as splitsService from "@/server/services/splits";
import type { SplitInput } from "@/server/services/splits";

// Thin adapters — logic lives in src/server/services/splits.ts, shared
// with the /api/v1/transactions/:id/splits Route Handler.

export async function setTransactionSplits(transactionId: string, splits: SplitInput[]) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await splitsService.setTransactionSplits({ supabase, householdId: current.householdId }, transactionId, splits);

  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
  revalidatePath("/planeamento");
}

export async function clearTransactionSplits(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await splitsService.clearTransactionSplits(
    { supabase, householdId: current.householdId },
    String(formData.get("transactionId") ?? ""),
  );

  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
  revalidatePath("/planeamento");
}
