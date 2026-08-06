import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as transactionsService from "@/server/services/transactions";

const UpdateCategorySchema = z.object({
  categoryId: z.string().min(1).nullable(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const { id } = await params;
    const parsed = UpdateCategorySchema.safeParse(await request.json());
    if (!parsed.success) {
      return fail("Dados inválidos.", 400);
    }

    const result = await transactionsService.updateTransactionCategory(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      id,
      parsed.data.categoryId,
    );

    return ok(result);
  });
}
