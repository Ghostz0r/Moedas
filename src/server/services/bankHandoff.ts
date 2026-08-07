import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { ServiceError } from "@/server/http";

// Enable Banking's Production app registration is tied to vendora.pt's
// redirect URI specifically (service-restricted — see CLAUDE.md). A mobile
// bank-connect handoff must always land the user there, regardless of which
// deployment's API served this request (e.g. new.vendora.pt) — there's no
// separate Enable Banking registration for any other origin, and there
// shouldn't be, since the bank-connect flow itself is otherwise unmodified.
const BANK_CONNECT_SITE_URL = process.env.BANK_CONNECT_SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "https://vendora.pt";

// Mints a one-time magic link that lands the mobile app's in-app browser
// already logged in on vendora.pt's real bank-connect page — reuses the
// existing /auth/confirm route (built for invite/reset emails) rather than
// Supabase's own generateLink `action_link`, matching the proven
// token_hash+type+next pattern (CLAUDE.md gotcha #9), not the raw
// Supabase-hosted verify URL.
export async function createBankConnectHandoffUrl(userEmail: string): Promise<string> {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: userEmail,
  });

  if (error || !data?.properties?.hashed_token) {
    throw new ServiceError("Não foi possível iniciar a ligação bancária.", 500);
  }

  const url = new URL("/auth/confirm", BANK_CONNECT_SITE_URL);
  url.searchParams.set("token_hash", data.properties.hashed_token);
  url.searchParams.set("type", "magiclink");
  url.searchParams.set("next", "/definicoes/ligacoes-bancarias");
  return url.toString();
}
