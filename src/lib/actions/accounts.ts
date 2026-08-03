"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { ACCOUNT_TYPES } from "@/lib/accountTypes";

export async function createAccount(formData: FormData) {
  const current = await requireHousehold();
  const name = String(formData.get("name") ?? "").trim();
  const type = String(formData.get("type") ?? "");

  if (!name) {
    throw new Error("Nome da conta em falta.");
  }
  if (!ACCOUNT_TYPES.includes(type as (typeof ACCOUNT_TYPES)[number])) {
    throw new Error("Tipo de conta inválido.");
  }

  const supabase = await createClient();
  const { error } = await supabase.from("accounts").insert({
    household_id: current.householdId,
    name,
    type,
    source: "manual",
  });

  if (error) {
    throw new Error("Não foi possível criar a conta.");
  }

  revalidatePath("/contas");
}

export async function deleteAccount(formData: FormData) {
  const current = await requireHousehold();
  const accountId = String(formData.get("accountId") ?? "");

  const supabase = await createClient();
  const { error } = await supabase
    .from("accounts")
    .delete()
    .eq("id", accountId)
    .eq("household_id", current.householdId);

  if (error) {
    throw new Error(
      "Não foi possível eliminar a conta. Verifique se não tem transações associadas.",
    );
  }

  revalidatePath("/contas");
}
