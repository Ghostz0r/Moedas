import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as budgetsService from "@/server/services/budgets";

const BatchSchema = z.object({
  entries: z.array(
    z.object({
      categoryId: z.string().min(1),
      month: z.string().min(1),
      amount: z.string(),
    }),
  ),
});

export async function POST(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const parsed = BatchSchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    await budgetsService.saveBudgetPlan(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      parsed.data.entries,
    );

    return ok({ saved: true });
  });
}
