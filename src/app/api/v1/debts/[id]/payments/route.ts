import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as personalDebtsService from "@/server/services/personalDebts";

const PaymentSchema = z.object({ amount: z.string().min(1) });

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const { id } = await params;
    const parsed = PaymentSchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    await personalDebtsService.recordPersonalDebtPayment(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      id,
      parsed.data.amount,
    );

    return ok({ recorded: true });
  });
}
