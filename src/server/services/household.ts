import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { ServiceError } from "@/server/http";
import type { ServiceContext } from "@/server/services/transactions";

export type Member = {
  userId: string;
  role: "owner" | "member";
  email: string;
  createdAt: string;
};

export type PendingInvite = {
  id: string;
  email: string;
  expiresAt: string;
};

// household_members only stores user_id — resolve display emails via the
// admin API (small household, so per-member lookups are fine).
export async function listMembers(
  ctx: ServiceContext,
  currentUserId: string,
  currentUserEmail: string,
): Promise<{ members: Member[]; pendingInvites: PendingInvite[] }> {
  const { data: members, error } = await ctx.supabase
    .from("household_members")
    .select("user_id, role, created_at")
    .eq("household_id", ctx.householdId);

  if (error) {
    throw new ServiceError("Não foi possível obter os membros.", 500);
  }

  const admin = createAdminClient();
  const membersWithEmail = await Promise.all(
    (members ?? []).map(async (member) => {
      const email =
        member.user_id === currentUserId
          ? currentUserEmail
          : ((await admin.auth.admin.getUserById(member.user_id)).data.user?.email ?? member.user_id);
      return {
        userId: member.user_id,
        role: member.role as "owner" | "member",
        email,
        createdAt: member.created_at,
      };
    }),
  );

  const { data: pendingInvites } = await ctx.supabase
    .from("household_invites")
    .select("id, email, expires_at")
    .eq("household_id", ctx.householdId)
    .is("accepted_at", null);

  return {
    members: membersWithEmail,
    pendingInvites: (pendingInvites ?? []).map((i) => ({ id: i.id, email: i.email, expiresAt: i.expires_at })),
  };
}

export async function inviteMember(
  ctx: { householdId: string; userId: string },
  email: string,
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) {
    throw new ServiceError("Email inválido.", 400);
  }

  const admin = createAdminClient();

  const { data: invite, error: insertError } = await admin
    .from("household_invites")
    .insert({
      household_id: ctx.householdId,
      email: normalizedEmail,
      invited_by: ctx.userId,
    })
    .select("token")
    .single();

  if (insertError || !invite) {
    throw new ServiceError("Não foi possível criar o convite.", 500);
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { error: inviteEmailError } = await admin.auth.admin.inviteUserByEmail(normalizedEmail, {
    redirectTo: `${siteUrl}/convite/${invite.token}`,
  });

  if (inviteEmailError) {
    await admin.from("household_invites").delete().eq("token", invite.token);
    throw new ServiceError(`Não foi possível enviar o convite: ${inviteEmailError.message}`, 500);
  }

  await admin.from("audit_log").insert({
    household_id: ctx.householdId,
    actor_id: ctx.userId,
    action: "invite_sent",
    target: normalizedEmail,
  });
}

// households has no client-side update policy (service-role only, by design —
// same as household_members/household_invites), so this writes through the
// admin client exactly like inviteMember/removeMember do, gated in code by
// requireHousehold() at the call site rather than by RLS.
export async function updateIncomeCategorySetting(
  ctx: { householdId: string },
  categoryId: string | null,
): Promise<void> {
  const admin = createAdminClient();

  if (categoryId) {
    const { data: category, error: categoryError } = await admin
      .from("categories")
      .select("id")
      .eq("id", categoryId)
      .eq("household_id", ctx.householdId)
      .eq("type", "income")
      .maybeSingle();

    if (categoryError || !category) {
      throw new ServiceError("Categoria inválida.", 400);
    }
  }

  const { error } = await admin
    .from("households")
    .update({ income_category_id: categoryId })
    .eq("id", ctx.householdId);

  if (error) {
    throw new ServiceError("Não foi possível guardar a definição.", 500);
  }
}

export async function removeMember(
  ctx: { householdId: string; userId: string },
  targetUserId: string,
): Promise<void> {
  if (!targetUserId) {
    throw new ServiceError("Membro inválido.", 400);
  }
  if (targetUserId === ctx.userId) {
    throw new ServiceError("Não pode remover-se a si próprio.", 400);
  }

  const admin = createAdminClient();

  const { error } = await admin
    .from("household_members")
    .delete()
    .eq("household_id", ctx.householdId)
    .eq("user_id", targetUserId);

  if (error) {
    throw new ServiceError("Não foi possível remover o membro.", 500);
  }

  await admin.from("audit_log").insert({
    household_id: ctx.householdId,
    actor_id: ctx.userId,
    action: "member_removed",
    target: targetUserId,
  });
}
