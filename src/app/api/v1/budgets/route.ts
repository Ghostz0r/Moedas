import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as budgetsService from "@/server/services/budgets";

const SetBudgetSchema = z.object({
  categoryId: z.string().min(1),
  month: z.string().min(1),
  amount: z.string().min(1),
  rollover: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const month = request.nextUrl.searchParams.get("month") ?? undefined;
    const budgets = await budgetsService.listBudgetStatus(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      month,
    );
    return ok(budgets);
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const parsed = SetBudgetSchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    await budgetsService.setBudget(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      parsed.data,
    );

    return ok({ saved: true });
  });
}
