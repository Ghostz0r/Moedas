"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireHousehold } from "@/lib/household";

async function requireOwner() {
  const current = await requireHousehold();
  if (current.role !== "owner") {
    throw new Error("Apenas o proprietário do agregado pode fazer isto.");
  }
  return current;
}

export async function inviteMember(formData: FormData) {
  const current = await requireOwner();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) {
    throw new Error("Email inválido.");
  }

  const admin = createAdminClient();

  const { data: invite, error: insertError } = await admin
    .from("household_invites")
    .insert({
      household_id: current.householdId,
      email,
      invited_by: current.userId,
    })
    .select("token")
    .single();

  if (insertError || !invite) {
    throw new Error("Não foi possível criar o convite.");
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  // This becomes {{ .RedirectTo }} in the Supabase email template, which wraps
  // it into /auth/confirm?token_hash=...&type=...&next={{ .RedirectTo }} —
  // see README for the exact template required.
  const { error: inviteEmailError } = await admin.auth.admin.inviteUserByEmail(
    email,
    { redirectTo: `${siteUrl}/convite/${invite.token}` },
  );

  if (inviteEmailError) {
    // Roll back the invite row so a stray record doesn't linger if the email never went out.
    await admin.from("household_invites").delete().eq("token", invite.token);
    throw new Error(`Não foi possível enviar o convite: ${inviteEmailError.message}`);
  }

  await admin.from("audit_log").insert({
    household_id: current.householdId,
    actor_id: current.userId,
    action: "invite_sent",
    target: email,
  });

  revalidatePath("/definicoes/membros");
}

export async function removeMember(formData: FormData) {
  const current = await requireOwner();
  const targetUserId = String(formData.get("userId") ?? "");

  if (!targetUserId) {
    throw new Error("Membro inválido.");
  }

  if (targetUserId === current.userId) {
    throw new Error("Não pode remover-se a si próprio.");
  }

  const admin = createAdminClient();

  const { error } = await admin
    .from("household_members")
    .delete()
    .eq("household_id", current.householdId)
    .eq("user_id", targetUserId);

  if (error) {
    throw new Error("Não foi possível remover o membro.");
  }

  await admin.from("audit_log").insert({
    household_id: current.householdId,
    actor_id: current.userId,
    action: "member_removed",
    target: targetUserId,
  });

  revalidatePath("/definicoes/membros");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
}
