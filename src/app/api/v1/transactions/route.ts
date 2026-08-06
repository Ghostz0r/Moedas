import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as transactionsService from "@/server/services/transactions";

const CreateTransactionSchema = z.object({
  accountId: z.string().min(1),
  categoryId: z.string().min(1).nullish(),
  date: z.string().min(1),
  kind: z.enum(["expense", "income"]),
  amount: z.string().min(1),
  description: z.string().nullish(),
});

export async function GET(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const { searchParams } = request.nextUrl;
    const typeParam = searchParams.get("type");

    const sortParam = searchParams.get("sort");

    const result = await transactionsService.listTransactions(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      {
        accountId: searchParams.get("accountId") ?? undefined,
        categoryId: searchParams.get("categoryId") ?? undefined,
        type: typeParam === "expense" || typeParam === "income" ? typeParam : undefined,
        from: searchParams.get("from") ?? undefined,
        to: searchParams.get("to") ?? undefined,
        q: searchParams.get("q") ?? undefined,
        page: Number(searchParams.get("page")) || undefined,
        pageSize: Number(searchParams.get("pageSize")) || undefined,
        sort: (transactionsService.SORTABLE_COLUMNS as readonly string[]).includes(sortParam ?? "")
          ? (sortParam as transactionsService.SortColumn)
          : undefined,
        ascending: searchParams.get("dir") === "asc",
      },
    );

    return ok(result);
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const parsed = CreateTransactionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return fail("Dados inválidos.", 400);
    }

    const result = await transactionsService.createTransaction(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      parsed.data,
    );

    return ok(result, 201);
  });
}
