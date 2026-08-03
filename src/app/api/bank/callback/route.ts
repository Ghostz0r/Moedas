import { NextResponse, type NextRequest } from "next/server";
import { handleAuthorizationCallback } from "@/lib/actions/bankConnections";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  const redirectUrl = new URL("/definicoes/ligacoes-bancarias", request.url);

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
