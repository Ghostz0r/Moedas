import { NextResponse, type NextRequest } from "next/server";
import { handleAuthorizationCallback } from "@/lib/actions/bankConnections";

// Built from NEXT_PUBLIC_SITE_URL, not `request.url` — see the comment in
// src/app/auth/confirm/route.ts for why the latter resolves to an
// unreachable https://<container-host>:3000/... origin behind Caddy.
export async function GET(request: NextRequest) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  const redirectUrl = new URL("/definicoes/ligacoes-bancarias", siteUrl);

  if (error || !code || !state) {
    redirectUrl.searchParams.set("erro", error ?? "Autorização cancelada.");
    return NextResponse.redirect(redirectUrl);
  }

  try {
    await handleAuthorizationCallback(state, code);
    redirectUrl.searchParams.set("sucesso", "1");
  } catch (err) {
    redirectUrl.searchParams.set(
      "erro",
      err instanceof Error ? err.message : "Falha ao ligar ao banco.",
    );
  }

  return NextResponse.redirect(redirectUrl);
}
