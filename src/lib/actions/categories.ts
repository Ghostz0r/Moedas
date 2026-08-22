"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import * as categoriesService from "@/server/services/categories";

// Not a FormData adapter — called directly from Planeamento's drag-reorder
// with a typed array, same pattern as budgets.ts's saveBudgetPlan.
export async function reorderCategories(orderedIds: string[]) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await categoriesService.reorderCategories({ supabase, householdId: current.householdId }, orderedIds);

  revalidatePath("/planeamento");
}
