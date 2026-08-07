import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import { createBankConnectHandoffUrl } from "@/server/services/bankHandoff";

// Mobile has no way to run Enable Banking's browser-redirect OAuth flow
// natively (no deep-linking built for it, by design — see the api-mobile
// plan's Phase 3 section). Instead: mint a one-time magic link into
// vendora.pt's existing, unmodified web bank-connect flow, and let the
// mobile app open it in an in-app browser.
export async function POST(request: NextRequest) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const url = await createBankConnectHandoffUrl(auth.household.userEmail);
    return ok({ url });
  });
}
