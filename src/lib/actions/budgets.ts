"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { parseAmountToCents } from "@/lib/format";

export async function setBudget(formData: FormData) {
  const current = await requireHousehold();
  const categoryId = String(formData.get("categoryId") ?? "");
  const month = String(formData.get("month") ?? "");
  const rawAmount = String(formData.get("amount") ?? "");
  const rollover = formData.get("rollover") === "on";

  if (!categoryId || !month || !rawAmount) {
    throw new Error("Preencha categoria, mês e valor.");
  }

  let amountCents: number;
  try {
    amountCents = parseAmountToCents(rawAmount);
  } catch {
    throw new Error("Valor inválido. Use o formato 0,00.");
  }
  if (amountCents <= 0) {
    throw new Error("O valor deve ser positivo.");
  }

  const supabase = await createClient();
  const { error } = await supabase.from("budgets").upsert(
    {
      household_id: current.householdId,
      category_id: categoryId,
      month,
      amount_planned_cents: amountCents,
      rollover,
    },
    { onConflict: "household_id,category_id,month" },
  );

  if (error) {
    throw new Error("Não foi possível guardar o orçamento.");
  }

  revalidatePath("/orcamentos");
}

export async function deleteBudget(formData: FormData) {
  const current = await requireHousehold();
  const budgetId = String(formData.get("budgetId") ?? "");

  const supabase = await createClient();
  const { error } = await supabase
    .from("budgets")
    .delete()
    .eq("id", budgetId)
    .eq("household_id", current.householdId);

  if (error) {
    throw new Error("Não foi possível eliminar o orçamento.");
  }

  revalidatePath("/orcamentos");
}

export async function copyPreviousMonthBudgets(formData: FormData) {
  const current = await requireHousehold();
  const month = String(formData.get("month") ?? "");
  if (!month) {
    throw new Error("Mês em falta.");
  }

  const [year, m] = month.split("-").map(Number);
  const prevDate = new Date(year, m - 2, 1);
  const previousMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}-01`;

  const supabase = await createClient();
  const { data: previousBudgets } = await supabase
    .from("budgets")
    .select("category_id, amount_planned_cents, rollover")
    .eq("household_id", current.householdId)
    .eq("month", previousMonth);

  if (previousBudgets?.length) {
    const rows = previousBudgets.map((b) => ({
      household_id: current.householdId,
      category_id: b.category_id,
      month,
      amount_planned_cents: b.amount_planned_cents,
      rollover: b.rollover,
    }));
    await supabase.from("budgets").upsert(rows, { onConflict: "household_id,category_id,month" });
  }

  revalidatePath("/orcamentos");
}
