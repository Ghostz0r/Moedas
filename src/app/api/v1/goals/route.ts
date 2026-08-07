import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as goalsService from "@/server/services/goals";

const CreateGoalSchema = z.object({
  name: z.string().min(1),
  targetAmount: z.string().min(1),
  targetDate: z.string().nullish(),
});

export async function GET(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const goals = await goalsService.listGoals({
      supabase: auth.household.supabase,
      householdId: auth.household.householdId,
    });
    return ok(goals);
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const parsed = CreateGoalSchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    await goalsService.createGoal(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      parsed.data,
    );

    return ok({ created: true }, 201);
  });
}
