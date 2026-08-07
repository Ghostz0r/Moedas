"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import * as goalsService from "@/server/services/goals";

// Thin FormData adapters — see src/lib/actions/transactions.ts for the
// pattern this mirrors. Logic lives in src/server/services/goals.ts,
// shared with the /api/v1/goals Route Handlers.

export async function createGoal(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await goalsService.createGoal(
    { supabase, householdId: current.householdId },
    {
      name: String(formData.get("name") ?? ""),
      targetAmount: String(formData.get("targetAmount") ?? ""),
      targetDate: String(formData.get("targetDate") ?? "") || null,
    },
  );

  revalidatePath("/objetivos");
}

export async function addContribution(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await goalsService.addContribution(
    { supabase, householdId: current.householdId },
    String(formData.get("goalId") ?? ""),
    String(formData.get("amount") ?? ""),
  );

  revalidatePath("/objetivos");
}

export async function deleteGoal(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await goalsService.deleteGoal(
    { supabase, householdId: current.householdId },
    String(formData.get("goalId") ?? ""),
  );

  revalidatePath("/objetivos");
}
