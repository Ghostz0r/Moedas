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
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
  const anon = createClient(supabaseUrl, publishableKey);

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

  // This becomes {{ .RedirectTo }} in the Supabase email template, which wraps
  // it into /auth/confirm?token_hash=...&type=...&next={{ .RedirectTo }} —
  // see README for the exact template required.
  const redirectTo = `${siteUrl}/convite/${invite.token}`;
  const { error: emailError } = await admin.auth.admin.inviteUserByEmail(
    ownerEmail,
    { redirectTo },
  );

  if (emailError) {
    // Most likely cause: an auth user with this email already exists in this
    // Supabase project (inviteUserByEmail only works for brand-new users).
    // The household/invite rows above are still valid — fall back to a
    // password-reset email, which re-authenticates them and lands on the
    // same accept-invite page to link them to the household.
    console.warn(`inviteUserByEmail failed (${emailError.message}), trying password reset instead...`);
    const { error: resetError } = await anon.auth.resetPasswordForEmail(ownerEmail, {
      redirectTo,
    });
    if (resetError) {
      console.error("Password reset fallback also failed:", resetError.message);
      process.exit(1);
    }
  }

  console.log(`Household "${householdName}" created.`);
  console.log(`Email sent to ${ownerEmail} — check your inbox to set a password.`);
}

main();
