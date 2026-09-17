import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as categoriesService from "@/server/services/categories";

const ReorderSchema = z.object({
  orderedIds: z.array(z.string().min(1)),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const parsed = ReorderSchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    await categoriesService.reorderCategories(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      parsed.data.orderedIds,
    );

    return ok({ reordered: true });
  });
}
