import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as householdService from "@/server/services/household";

const IncomeCategorySchema = z.object({
  categoryId: z.string().min(1).nullable(),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const parsed = IncomeCategorySchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    await householdService.updateIncomeCategorySetting(
      { householdId: auth.household.householdId },
      parsed.data.categoryId,
    );

    return ok({ saved: true });
  });
}
