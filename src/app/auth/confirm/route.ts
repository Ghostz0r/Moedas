import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// Target of Supabase's invite/reset-password emails. Verifies the token
// server-side (so the resulting session cookie is actually set — the old
// hash-fragment tokens never reach the server, which breaks SSR route
// protection in proxy.ts) then forwards to `next`.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/dashboard";

  if (!tokenHash || !type) {
    const url = new URL("/login", request.url);
    url.searchParams.set("erro", "Hiperligação inválida.");
    return NextResponse.redirect(url);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    type,
    token_hash: tokenHash,
  });

  if (error) {
    const url = new URL("/login", request.url);
    url.searchParams.set("erro", "Hiperligação inválida ou expirada.");
    return NextResponse.redirect(url);
  }

  return NextResponse.redirect(new URL(next, request.url));
}
