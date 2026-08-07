"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import * as budgetsService from "@/server/services/budgets";

// Thin FormData adapters — logic lives in src/server/services/budgets.ts,
// shared with the /api/v1/budgets Route Handlers.

export async function setBudget(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await budgetsService.setBudget(
    { supabase, householdId: current.householdId },
    {
      categoryId: String(formData.get("categoryId") ?? ""),
      month: String(formData.get("month") ?? ""),
      amount: String(formData.get("amount") ?? ""),
      rollover: formData.get("rollover") === "on",
    },
  );

  revalidatePath("/orcamentos");
}

export async function deleteBudget(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await budgetsService.deleteBudget(
    { supabase, householdId: current.householdId },
    String(formData.get("budgetId") ?? ""),
  );

  revalidatePath("/orcamentos");
}

export async function copyPreviousMonthBudgets(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await budgetsService.copyPreviousMonthBudgets(
    { supabase, householdId: current.householdId },
    String(formData.get("month") ?? ""),
  );

  revalidatePath("/orcamentos");
}
