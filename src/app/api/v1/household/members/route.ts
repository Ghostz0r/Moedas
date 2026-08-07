import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as householdService from "@/server/services/household";

const InviteSchema = z.object({ email: z.string().email() });

export async function GET(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const result = await householdService.listMembers(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      auth.household.userId,
      auth.household.userEmail,
    );
    return ok(result);
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);
  if (auth.household.role !== "owner") {
    return fail("Apenas o proprietário do agregado pode fazer isto.", 403);
  }

  return withErrorHandling(async () => {
    const parsed = InviteSchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    await householdService.inviteMember(
      { householdId: auth.household.householdId, userId: auth.household.userId },
      parsed.data.email,
    );

    return ok({ invited: true }, 201);
  });
}
