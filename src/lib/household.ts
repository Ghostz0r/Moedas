import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

// Sentinel for the "Receita esperada" setting's <Select> — Radix Select
// items can't have an empty-string value, so this represents "unset / use
// the default Salário-by-name fallback" instead of a real category id.
export const AUTO_INCOME_CATEGORY = "__auto__";

export type CurrentHousehold = {
  householdId: string;
  householdName: string;
  incomeCategoryId: string | null;
  role: "owner" | "member";
  userId: string;
  userEmail: string;
};

// MVP assumption: each user belongs to exactly one household. The schema
// doesn't forbid more, but nothing in the UI supports switching between them yet.
export async function requireHousehold(): Promise<CurrentHousehold> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: membership } = await supabase
    .from("household_members")
    .select("household_id, role, households(name, income_category_id)")
    .eq("user_id", user.id)
    .single();

  if (!membership) {
    redirect("/login?erro=A%20sua%20conta%20n%C3%A3o%20est%C3%A1%20associada%20a%20nenhum%20agregado.");
  }

  const households = membership.households as unknown as { name: string; income_category_id: string | null } | null;

  return {
    householdId: membership.household_id,
    householdName: households?.name ?? "",
    incomeCategoryId: households?.income_category_id ?? null,
    role: membership.role as "owner" | "member",
    userId: user.id,
    userEmail: user.email ?? "",
  };
}
