import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail } from "@/server/http";

export async function GET(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  const { data, error } = await auth.household.supabase
    .from("categories")
    .select("id, name, type, parent_id")
    .eq("household_id", auth.household.householdId)
    .order("name", { ascending: true });

  if (error) {
    return fail("Não foi possível obter as categorias.", 500);
  }

  return ok(
    (data ?? []).map((c) => ({ id: c.id, name: c.name, type: c.type, parentId: c.parent_id })),
  );
}
