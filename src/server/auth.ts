import "server-only";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

export type ApiHousehold = {
  supabase: SupabaseClient;
  householdId: string;
  householdName: string;
  incomeCategoryId: string | null;
  role: "owner" | "member";
  userId: string;
  userEmail: string;
};

export type AuthResult =
  | { ok: true; household: ApiHousehold }
  | { ok: false; status: number; message: string };

// Bearer-token equivalent of src/lib/household.ts's requireHousehold(). The
// web app authenticates via a cookie session (@supabase/ssr); a non-browser
// client (mobile, or the API-driven web pages on this branch — see the plan
// file's "Second API client" section) sends the same JWT as an
// `Authorization: Bearer <token>` header instead. Either way the token
// resolves to the same auth.uid(), so building a plain supabase-js client
// bound to that header and letting RLS (is_household_member()) do the
// authorization is the same trust model as the cookie flow — not a second
// authorization system to keep in sync with the SQL.
export async function requireHouseholdFromRequest(
  request: NextRequest,
): Promise<AuthResult> {
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.match(/^Bearer (.+)$/)?.[1];

  if (!token) {
    return { ok: false, status: 401, message: "Não autenticado." };
  }

  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { global: { headers: { Authorization: `Bearer ${token}` } } },
  );

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser(token);

  if (userError || !user) {
    return { ok: false, status: 401, message: "Sessão inválida ou expirada." };
  }

  const { data: membership } = await supabase
    .from("household_members")
    .select("household_id, role, households(name, income_category_id)")
    .eq("user_id", user.id)
    .single();

  if (!membership) {
    return { ok: false, status: 403, message: "Conta sem agregado associado." };
  }

  const households = membership.households as unknown as { name: string; income_category_id: string | null } | null;

  return {
    ok: true,
    household: {
      supabase,
      householdId: membership.household_id,
      householdName: households?.name ?? "",
      incomeCategoryId: households?.income_category_id ?? null,
      role: membership.role as "owner" | "member",
      userId: user.id,
      userEmail: user.email ?? "",
    },
  };
}
