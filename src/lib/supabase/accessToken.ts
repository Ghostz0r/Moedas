import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// The browser still only ever sees a cookie session — this pulls the
// underlying access_token out of it so Server Components/Actions on this
// branch can call the internal /api/v1/* API the same way the mobile app
// does (Authorization: Bearer <token>), instead of querying Supabase
// directly. See the "Second API client" section of the api-mobile plan.
export async function getAccessToken(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    redirect("/login");
  }

  return session.access_token;
}
