"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import * as personalDebtsService from "@/server/services/personalDebts";

// Thin FormData adapters — logic lives in
// src/server/services/personalDebts.ts, shared with the /api/v1/debts
// Route Handlers.

export async function createPersonalDebt(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await personalDebtsService.createPersonalDebt(
    { supabase, householdId: current.householdId },
    {
      counterparty: String(formData.get("counterparty") ?? ""),
      direction: String(formData.get("direction") ?? ""),
      principal: String(formData.get("principal") ?? ""),
      interestRate: String(formData.get("interestRate") ?? ""),
      minimumPayment: String(formData.get("minimumPayment") ?? ""),
      notes: String(formData.get("notes") ?? ""),
    },
  );

  revalidatePath("/dividas");
}

export async function recordPersonalDebtPayment(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await personalDebtsService.recordPersonalDebtPayment(
    { supabase, householdId: current.householdId },
    String(formData.get("debtId") ?? ""),
    String(formData.get("amount") ?? ""),
  );

  revalidatePath("/dividas");
}

export async function deletePersonalDebt(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await personalDebtsService.deletePersonalDebt(
    { supabase, householdId: current.householdId },
    String(formData.get("debtId") ?? ""),
  );

  revalidatePath("/dividas");
}
