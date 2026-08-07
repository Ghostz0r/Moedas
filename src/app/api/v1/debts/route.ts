import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as personalDebtsService from "@/server/services/personalDebts";

const CreateDebtSchema = z.object({
  counterparty: z.string().min(1),
  direction: z.enum(["devemos", "devem_nos"]),
  principal: z.string().min(1),
  interestRate: z.string().nullish(),
  minimumPayment: z.string().nullish(),
  notes: z.string().nullish(),
});

export async function GET(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const debts = await personalDebtsService.listPersonalDebts({
      supabase: auth.household.supabase,
      householdId: auth.household.householdId,
    });
    return ok(debts);
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const parsed = CreateDebtSchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    await personalDebtsService.createPersonalDebt(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      parsed.data,
    );

    return ok({ created: true }, 201);
  });
}
