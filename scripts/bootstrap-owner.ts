/**
 * One-off setup: creates the first household and invites its owner.
 * Needed because Moedas is invite-only — there's no public signup to bootstrap from.
 *
 * Usage:
 *   npm run bootstrap:owner -- "Família Sousa" owner@example.com
 *
 * Requires SUPABASE_URL, SUPABASE_SECRET_KEY, and NEXT_PUBLIC_SITE_URL in .env.
 */
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";

config();

async function main() {
  const [householdName, ownerEmail] = process.argv.slice(2);

  if (!householdName || !ownerEmail) {
    console.error(
      'Usage: npm run bootstrap:owner -- "Nome do Agregado" owner@example.com',
    );
    process.exit(1);
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  if (!supabaseUrl || !secretKey) {
    console.error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env");
    process.exit(1);
  }

  const admin = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: household, error: householdError } = await admin
    .from("households")
    .insert({ name: householdName })
    .select("id")
    .single();

  if (householdError || !household) {
    console.error("Failed to create household:", householdError?.message);
    process.exit(1);
  }

  const { data: invite, error: inviteError } = await admin
    .from("household_invites")
    .insert({
      household_id: household.id,
      email: ownerEmail.toLowerCase(),
      role: "owner",
      invited_by: null,
    })
    .select("token")
    .single();

  if (inviteError || !invite) {
    console.error("Failed to create owner invite:", inviteError?.message);
    process.exit(1);
  }

  const { error: emailError } = await admin.auth.admin.inviteUserByEmail(
    ownerEmail,
    { redirectTo: `${siteUrl}/convite/${invite.token}` },
  );

  if (emailError) {
    console.error("Failed to send invite email:", emailError.message);
    process.exit(1);
  }

  console.log(`Household "${householdName}" created.`);
  console.log(`Invite sent to ${ownerEmail} — check your inbox to set a password.`);
}

main();
