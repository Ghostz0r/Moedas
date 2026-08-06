import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail } from "@/server/http";

export async function GET(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  const { householdId, householdName, role, userId, userEmail } = auth.household;
  return ok({ householdId, householdName, role, userId, email: userEmail });
}
