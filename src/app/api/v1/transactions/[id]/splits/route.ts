import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as splitsService from "@/server/services/splits";

const SplitsSchema = z.object({
  splits: z.array(z.object({ categoryId: z.string().min(1), amountCents: z.number().positive() })),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const { id } = await params;
    const parsed = SplitsSchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    await splitsService.setTransactionSplits(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      id,
      parsed.data.splits,
    );

    return ok({ saved: true });
  });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const { id } = await params;
    await splitsService.clearTransactionSplits(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      id,
    );
    return ok({ cleared: true });
  });
}
