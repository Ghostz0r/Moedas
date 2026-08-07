import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as goalsService from "@/server/services/goals";

const ContributionSchema = z.object({ amount: z.string().min(1) });

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const { id } = await params;
    const parsed = ContributionSchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    await goalsService.addContribution(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      id,
      parsed.data.amount,
    );

    return ok({ added: true });
  });
}
