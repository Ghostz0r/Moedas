import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as budgetsService from "@/server/services/budgets";

const RolloverSchema = z.object({
  categoryId: z.string().min(1),
  month: z.string().min(1),
  rollover: z.boolean(),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const parsed = RolloverSchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    await budgetsService.setBudgetRollover(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      parsed.data,
    );

    return ok({ saved: true });
  });
}
