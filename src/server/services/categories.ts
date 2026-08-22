import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ServiceError } from "@/server/http";

// Persists a new drag-and-drop order from Planeamento's category cards.
// Same shape as accounts.ts's reorderAccounts — ids not belonging to this
// household simply match zero rows (still scoped by household_id) rather
// than erroring.
export async function reorderCategories(
  ctx: { supabase: SupabaseClient; householdId: string },
  orderedIds: string[],
) {
  if (orderedIds.length === 0) return;

  const results = await Promise.all(
    orderedIds.map((id, index) =>
      ctx.supabase.from("categories").update({ sort_order: index }).eq("id", id).eq("household_id", ctx.householdId),
    ),
  );

  if (results.some((r) => r.error)) {
    throw new ServiceError("Não foi possível reordenar as categorias.", 500);
  }
}
