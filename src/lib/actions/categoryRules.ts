"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { MATCH_TYPES, matchCategoryRule, type CategoryRule } from "@/lib/categoryRules";

export async function createCategoryRule(formData: FormData) {
  const current = await requireHousehold();
  const pattern = String(formData.get("pattern") ?? "").trim();
  const matchType = String(formData.get("matchType") ?? "contains");
  const categoryId = String(formData.get("categoryId") ?? "");

  if (!pattern || !categoryId) {
    throw new Error("Preencha o padrão e a categoria.");
  }
  if (!MATCH_TYPES.includes(matchType as (typeof MATCH_TYPES)[number])) {
    throw new Error("Tipo de correspondência inválido.");
  }

  const supabase = await createClient();
  const { error } = await supabase.from("category_rules").insert({
    household_id: current.householdId,
    category_id: categoryId,
    match_type: matchType,
    pattern,
  });

  if (error) {
    throw new Error("Não foi possível criar a regra.");
  }

  revalidatePath("/definicoes/regras-categorias");
}

export async function deleteCategoryRule(formData: FormData) {
  const current = await requireHousehold();
  const ruleId = String(formData.get("ruleId") ?? "");

  const supabase = await createClient();
  const { error } = await supabase
    .from("category_rules")
    .delete()
    .eq("id", ruleId)
    .eq("household_id", current.householdId);

  if (error) {
    throw new Error("Não foi possível eliminar a regra.");
  }

  revalidatePath("/definicoes/regras-categorias");
}

// Retroactively applies existing rules to already-imported transactions that
// have no category yet — useful right after setting up rules for the first
// time, or after a CSV import done before a matching rule existed.
export async function applyCategoryRulesToUncategorized() {
  const current = await requireHousehold();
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

  let updated = 0;
  if (rules.length > 0) {
    const { data: uncategorized } = await supabase
      .from("transactions")
      .select("id, description")
      .eq("household_id", current.householdId)
      .is("category_id", null);

    for (const tx of uncategorized ?? []) {
      const categoryId = matchCategoryRule(tx.description, rules);
      if (!categoryId) continue;
      const { error } = await supabase
        .from("transactions")
        .update({ category_id: categoryId })
        .eq("id", tx.id);
      if (!error) updated++;
    }
  }

  revalidatePath("/transacoes");
  revalidatePath("/dashboard");
  redirect(`/definicoes/regras-categorias?aplicadas=${updated}`);
}
