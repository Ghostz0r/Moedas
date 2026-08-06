import "server-only";
import { getAccessToken } from "@/lib/supabase/accessToken";

// Thin wrapper around the self-fetch pattern described in the "Second API
// client" section of the api-mobile plan: Server Components/Actions on
// this branch call their own /api/v1/* API instead of querying Supabase
// directly, using the token pulled from the existing cookie session.
//
// Deliberately NOT NEXT_PUBLIC_SITE_URL: that var is build-time-inlined
// (NEXT_PUBLIC_* — see CLAUDE.md gotcha #4) and holds the public HTTPS
// domain, which is right for externally-visible redirect targets (Enable
// Banking OAuth, /auth/confirm) but wrong here — a self-fetch never leaves
// the box, so routing it through the public domain/TLS/Caddy would be a
// needless round trip, and baking it in at build time would make local
// testing silently hit whatever domain the last build was made for instead
// of the server actually running. INTERNAL_API_BASE_URL is read at request
// time and defaults to the container's own loopback address.
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getAccessToken();
  const base = process.env.INTERNAL_API_BASE_URL ?? `http://127.0.0.1:${process.env.PORT ?? 3000}`;

  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      ...init?.headers,
      Authorization: `Bearer ${token}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
    cache: "no-store",
  });

  const body = await res.json();

  if (!res.ok) {
    throw new Error(body?.error?.message ?? "Ocorreu um erro. Tente novamente.");
  }

  return body.data as T;
}
