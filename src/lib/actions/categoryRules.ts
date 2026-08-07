"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import * as categoryRulesService from "@/server/services/categoryRules";

// Thin FormData adapters — logic lives in
// src/server/services/categoryRules.ts, shared with the
// /api/v1/category-rules Route Handlers.

export async function createCategoryRule(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await categoryRulesService.createCategoryRule(
    { supabase, householdId: current.householdId },
    {
      pattern: String(formData.get("pattern") ?? ""),
      matchType: String(formData.get("matchType") ?? "contains"),
      categoryId: String(formData.get("categoryId") ?? ""),
    },
  );

  revalidatePath("/definicoes/regras-categorias");
}

export async function deleteCategoryRule(formData: FormData) {
  const current = await requireHousehold();
  const supabase = await createClient();

  await categoryRulesService.deleteCategoryRule(
    { supabase, householdId: current.householdId },
    String(formData.get("ruleId") ?? ""),
  );

  revalidatePath("/definicoes/regras-categorias");
}

export async function applyCategoryRulesToUncategorized() {
  const current = await requireHousehold();
  const supabase = await createClient();

  const updated = await categoryRulesService.applyCategoryRulesToUncategorized({
    supabase,
    householdId: current.householdId,
  });

  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
  redirect(`/definicoes/regras-categorias?aplicadas=${updated}`);
}
