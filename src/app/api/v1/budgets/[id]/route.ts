import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as budgetsService from "@/server/services/budgets";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const { id } = await params;
    await budgetsService.deleteBudget(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      id,
    );
    return ok({ deleted: true });
  });
}
