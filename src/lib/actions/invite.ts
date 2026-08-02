"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Called after the invitee has clicked the Supabase invite email link (which logs
// them in) and set their password client-side. This is what actually grants
// household access — until this runs, being authenticated grants nothing.
export async function finalizeInviteAcceptance(token: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?erro=Sess%C3%A3o%20expirada.%20Tente%20o%20link%20do%20convite%20novamente.`);
  }

  const admin = createAdminClient();

  const { data: invite } = await admin
    .from("household_invites")
    .select("id, household_id, email, role, expires_at, accepted_at")
    .eq("token", token)
    .single();

  if (!invite || invite.accepted_at || new Date(invite.expires_at) < new Date()) {
    redirect("/login?erro=Convite%20inv%C3%A1lido%20ou%20expirado.");
  }

  if (invite.email.toLowerCase() !== user.email?.toLowerCase()) {
    redirect("/login?erro=Este%20convite%20n%C3%A3o%20corresponde%20%C3%A0%20sua%20conta.");
  }

  const { error: memberError } = await admin.from("household_members").insert({
    household_id: invite.household_id,
    user_id: user.id,
    role: invite.role,
  });

  if (memberError) {
    redirect("/login?erro=N%C3%A3o%20foi%20poss%C3%ADvel%20associar%20a%20conta%20ao%20agregado.");
  }

  await admin
    .from("household_invites")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invite.id);

  await admin.from("audit_log").insert({
    household_id: invite.household_id,
    actor_id: user.id,
    action: "invite_accepted",
    target: user.email,
  });

  redirect("/dashboard");
}
