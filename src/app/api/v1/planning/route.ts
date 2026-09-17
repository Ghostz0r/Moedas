import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import { getPlanningData } from "@/server/services/planning";

export async function GET(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const monthParam = request.nextUrl.searchParams.get("month") ?? undefined;
    const data = await getPlanningData(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      { monthParam, incomeCategoryId: auth.household.incomeCategoryId },
    );
    return ok(data);
  });
}
