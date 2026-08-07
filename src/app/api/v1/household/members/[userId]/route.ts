import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as householdService from "@/server/services/household";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> },
) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);
  if (auth.household.role !== "owner") {
    return fail("Apenas o proprietário do agregado pode fazer isto.", 403);
  }

  return withErrorHandling(async () => {
    const { userId } = await params;
    await householdService.removeMember(
      { householdId: auth.household.householdId, userId: auth.household.userId },
      userId,
    );
    return ok({ removed: true });
  });
}
