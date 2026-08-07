import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as categoryRulesService from "@/server/services/categoryRules";

const CreateRuleSchema = z.object({
  pattern: z.string().min(1),
  matchType: z.string().min(1),
  categoryId: z.string().min(1),
});

export async function GET(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const rules = await categoryRulesService.listCategoryRules({
      supabase: auth.household.supabase,
      householdId: auth.household.householdId,
    });
    return ok(rules);
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const parsed = CreateRuleSchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    await categoryRulesService.createCategoryRule(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      parsed.data,
    );

    return ok({ created: true }, 201);
  });
}
