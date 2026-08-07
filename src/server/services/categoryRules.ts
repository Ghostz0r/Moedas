import "server-only";
import { MATCH_TYPES, matchCategoryRule, type CategoryRule } from "@/lib/categoryRules";
import { ServiceError } from "@/server/http";
import type { ServiceContext } from "@/server/services/transactions";

export type CategoryRuleRow = {
  id: string;
  pattern: string;
  matchType: CategoryRule["matchType"];
  categoryId: string;
  categoryName: string | null;
};

export async function listCategoryRules(ctx: ServiceContext): Promise<CategoryRuleRow[]> {
  const { data, error } = await ctx.supabase
    .from("category_rules")
    .select("id, pattern, match_type, category_id, categories(name)")
    .eq("household_id", ctx.householdId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new ServiceError("Não foi possível obter as regras.", 500);
  }

  return (data ?? []).map((r) => {
    const category = r.categories as unknown as { name: string } | { name: string }[] | null;
    const categoryName = Array.isArray(category) ? category[0]?.name : category?.name;
    return {
      id: r.id,
      pattern: r.pattern,
      matchType: r.match_type as CategoryRule["matchType"],
      categoryId: r.category_id,
      categoryName: categoryName ?? null,
    };
  });
}

export async function createCategoryRule(
  ctx: ServiceContext,
  input: { pattern: string; matchType: string; categoryId: string },
) {
  const pattern = input.pattern.trim();
  if (!pattern || !input.categoryId) {
    throw new ServiceError("Preencha o padrão e a categoria.", 400);
  }
  if (!MATCH_TYPES.includes(input.matchType as (typeof MATCH_TYPES)[number])) {
    throw new ServiceError("Tipo de correspondência inválido.", 400);
  }

  const { error } = await ctx.supabase.from("category_rules").insert({
    household_id: ctx.householdId,
    category_id: input.categoryId,
    match_type: input.matchType,
    pattern,
  });

  if (error) {
    throw new ServiceError("Não foi possível criar a regra.", 500);
  }
}

export async function deleteCategoryRule(ctx: ServiceContext, ruleId: string) {
  const { error } = await ctx.supabase
    .from("category_rules")
    .delete()
    .eq("id", ruleId)
    .eq("household_id", ctx.householdId);

  if (error) {
    throw new ServiceError("Não foi possível eliminar a regra.", 500);
  }
}

// Retroactively applies existing rules to already-imported transactions that
// have no category yet. Returns the count updated — callers decide how to
// present that (Server Action redirects with it as a query param, API just
// returns it as JSON).
export async function applyCategoryRulesToUncategorized(ctx: ServiceContext): Promise<number> {
  const { data: ruleRows } = await ctx.supabase
    .from("category_rules")
    .select("pattern, match_type, category_id")
    .eq("household_id", ctx.householdId)
    .order("created_at", { ascending: true });

  const rules: CategoryRule[] = (ruleRows ?? []).map((r) => ({
    pattern: r.pattern,
    matchType: r.match_type as CategoryRule["matchType"],
    categoryId: r.category_id,
  }));

  let updated = 0;
  if (rules.length > 0) {
    const { data: uncategorized } = await ctx.supabase
      .from("transactions")
      .select("id, description")
      .eq("household_id", ctx.householdId)
      .is("category_id", null);

    for (const tx of uncategorized ?? []) {
      const categoryId = matchCategoryRule(tx.description, rules);
      if (!categoryId) continue;
      const { error } = await ctx.supabase
        .from("transactions")
        .update({ category_id: categoryId })
        .eq("id", tx.id);
      if (!error) updated++;
    }
  }

  return updated;
}
