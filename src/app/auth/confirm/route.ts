import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// Target of Supabase's invite/reset-password emails. Verifies the token
// server-side (so the resulting session cookie is actually set — the old
// hash-fragment tokens never reach the server, which breaks SSR route
// protection in proxy.ts) then forwards to `next`.
//
// Redirects are built from NEXT_PUBLIC_SITE_URL rather than `request.url`:
// the standalone server.js build resolves `request.url`'s origin from the
// server's own bound HOSTNAME/PORT (see docker-compose.yml), not the
// incoming Host header, so `new URL(next, request.url)` behind the VPS's
// Caddy reverse proxy produced unreachable redirects like
// `https://0.0.0.0:3000/dashboard` instead of `https://vendora.pt/dashboard`.
export async function GET(request: NextRequest) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/dashboard";

  if (!tokenHash || !type) {
    const url = new URL("/login", siteUrl);
    url.searchParams.set("erro", "Hiperligação inválida.");
    return NextResponse.redirect(url);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    type,
    token_hash: tokenHash,
  });

  if (error) {
    const url = new URL("/login", siteUrl);
    url.searchParams.set("erro", "Hiperligação inválida ou expirada.");
    return NextResponse.redirect(url);
  }

  return NextResponse.redirect(new URL(next, siteUrl));
}
