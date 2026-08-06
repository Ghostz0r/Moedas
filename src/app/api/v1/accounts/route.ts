import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import { listAccountsWithBalances } from "@/server/services/accounts";

export async function GET(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const accounts = await listAccountsWithBalances({
      supabase: auth.household.supabase,
      householdId: auth.household.householdId,
    });
    return ok(accounts);
  });
}
