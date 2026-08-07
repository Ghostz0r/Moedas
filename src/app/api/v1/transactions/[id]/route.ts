import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as transactionsService from "@/server/services/transactions";

const UpdateTransactionSchema = z.object({
  accountId: z.string().min(1).optional(),
  categoryId: z.string().min(1).nullish(),
  date: z.string().min(1).optional(),
  kind: z.enum(["expense", "income"]).optional(),
  amount: z.string().min(1).optional(),
  description: z.string().nullish(),
  notes: z.string().nullish(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const { id } = await params;
    const parsed = UpdateTransactionSchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    const result = await transactionsService.updateTransaction(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      id,
      parsed.data,
    );

    return ok(result);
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
    await transactionsService.deleteTransaction(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      id,
    );
    return ok({ deleted: true });
  });
}
