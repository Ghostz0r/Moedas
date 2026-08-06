import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import { listBudgetStatus } from "@/server/services/budgets";

export async function GET(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const month = request.nextUrl.searchParams.get("month") ?? undefined;
    const budgets = await listBudgetStatus(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      month,
    );
    return ok(budgets);
  });
}
