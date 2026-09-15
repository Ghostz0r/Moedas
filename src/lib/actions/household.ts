"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold, AUTO_INCOME_CATEGORY } from "@/lib/household";
import * as householdService from "@/server/services/household";

async function requireOwner() {
  const current = await requireHousehold();
  if (current.role !== "owner") {
    throw new Error("Apenas o proprietário do agregado pode fazer isto.");
  }
  return current;
}

// Thin FormData adapters — logic lives in src/server/services/household.ts,
// shared with the /api/v1/household/members Route Handlers.

export async function inviteMember(formData: FormData) {
  const current = await requireOwner();

  await householdService.inviteMember(
    { householdId: current.householdId, userId: current.userId },
    String(formData.get("email") ?? ""),
  );

  revalidatePath("/definicoes/membros");
}

export async function removeMember(formData: FormData) {
  const current = await requireOwner();

  await householdService.removeMember(
    { householdId: current.householdId, userId: current.userId },
    String(formData.get("userId") ?? ""),
  );

  revalidatePath("/definicoes/membros");
}

// Shared household preference, not a membership concern — any member can
// change it (same convention as categories/budgets), no requireOwner() gate.
export async function updateIncomeCategorySetting(formData: FormData) {
  const current = await requireHousehold();

  const raw = String(formData.get("categoryId") ?? "");
  await householdService.updateIncomeCategorySetting(
    { householdId: current.householdId },
    raw === "" || raw === AUTO_INCOME_CATEGORY ? null : raw,
  );

  revalidatePath("/definicoes/receita-esperada");
  revalidatePath("/planeamento");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
}
