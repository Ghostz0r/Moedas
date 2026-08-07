import { supabase } from "./supabase";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL!;

// Same Bearer-token pattern as the web app's rewired pages
// (src/lib/apiClient.ts) — the mobile app is just another client of
// /api/v1/*, same envelope ({ data } / { error: { message } }), same auth.
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    throw new Error("Sessão inválida ou expirada.");
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...init?.headers,
      Authorization: `Bearer ${session.access_token}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
  });

  const body = await res.json();

  if (!res.ok) {
    throw new Error(body?.error?.message ?? "Ocorreu um erro. Tente novamente.");
  }

  return body.data as T;
}
