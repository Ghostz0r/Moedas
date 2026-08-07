import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as accountsService from "@/server/services/accounts";
import { ACCOUNT_TYPES } from "@/lib/accountTypes";

const CreateAccountSchema = z.object({
  name: z.string().min(1),
  type: z.enum(ACCOUNT_TYPES),
});

export async function GET(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const accounts = await accountsService.listAccountsWithBalances({
      supabase: auth.household.supabase,
      householdId: auth.household.householdId,
    });
    return ok(accounts);
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const parsed = CreateAccountSchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    await accountsService.createAccount(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      parsed.data,
    );

    return ok({ created: true }, 201);
  });
}
