import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as transactionsService from "@/server/services/transactions";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const { id } = await params;
    const result = await transactionsService.duplicateTransaction(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      id,
    );

    return ok(result, 201);
  });
}
