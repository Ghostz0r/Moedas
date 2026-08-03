"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { parseAmountToCents } from "@/lib/format";

export async function createGoal(formData: FormData) {
  const current = await requireHousehold();
  const name = String(formData.get("name") ?? "").trim();
  const rawTarget = String(formData.get("targetAmount") ?? "");
  const targetDate = String(formData.get("targetDate") ?? "") || null;

  if (!name || !rawTarget) {
    throw new Error("Preencha o nome e o valor alvo.");
  }

  let targetAmountCents: number;
  try {
    targetAmountCents = parseAmountToCents(rawTarget);
  } catch {
    throw new Error("Valor inválido.");
  }
  if (targetAmountCents <= 0) {
    throw new Error("O valor alvo deve ser positivo.");
  }

  const supabase = await createClient();
  const { error } = await supabase.from("savings_goals").insert({
    household_id: current.householdId,
    name,
    target_amount_cents: targetAmountCents,
    target_date: targetDate,
  });

  if (error) {
    throw new Error("Não foi possível criar o objetivo.");
  }

  revalidatePath("/objetivos");
}

export async function addContribution(formData: FormData) {
  const current = await requireHousehold();
  const goalId = String(formData.get("goalId") ?? "");
  const rawAmount = String(formData.get("amount") ?? "");

  let amountCents: number;
  try {
    amountCents = parseAmountToCents(rawAmount);
  } catch {
    throw new Error("Valor inválido.");
  }
  if (amountCents === 0) {
    throw new Error("O valor não pode ser zero.");
  }

  const supabase = await createClient();
  const { data: goal, error: fetchError } = await supabase
    .from("savings_goals")
    .select("current_amount_cents")
    .eq("id", goalId)
    .eq("household_id", current.householdId)
    .single();

  if (fetchError || !goal) {
    throw new Error("Objetivo não encontrado.");
  }

  const { error } = await supabase
    .from("savings_goals")
    .update({ current_amount_cents: Math.max(0, goal.current_amount_cents + amountCents) })
    .eq("id", goalId)
    .eq("household_id", current.householdId);

  if (error) {
    throw new Error("Não foi possível registar a contribuição.");
  }

  revalidatePath("/objetivos");
}

export async function deleteGoal(formData: FormData) {
  const current = await requireHousehold();
  const goalId = String(formData.get("goalId") ?? "");

  const supabase = await createClient();
  const { error } = await supabase
    .from("savings_goals")
    .delete()
    .eq("id", goalId)
    .eq("household_id", current.householdId);

  if (error) {
    throw new Error("Não foi possível eliminar o objetivo.");
  }

  revalidatePath("/objetivos");
}
