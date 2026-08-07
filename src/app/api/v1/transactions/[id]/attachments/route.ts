import { z } from "zod";
import type { NextRequest } from "next/server";
import { requireHouseholdFromRequest } from "@/server/auth";
import { ok, fail, withErrorHandling } from "@/server/http";
import * as attachmentsService from "@/server/services/attachments";

const CreateAttachmentSchema = z.object({
  storagePath: z.string().min(1),
  fileName: z.string().min(1),
  contentType: z.string().min(1),
  sizeBytes: z.number().nonnegative(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const { id } = await params;
    const attachments = await attachmentsService.listAttachments(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      id,
    );
    return ok(attachments);
  });
}

// The binary upload itself already happened client-side, directly against
// Supabase Storage (see src/server/services/attachments.ts) — this just
// records the metadata row once that succeeds.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireHouseholdFromRequest(request);
  if (!auth.ok) return fail(auth.message, auth.status);

  return withErrorHandling(async () => {
    const { id } = await params;
    const parsed = CreateAttachmentSchema.safeParse(await request.json());
    if (!parsed.success) return fail("Dados inválidos.", 400);

    const result = await attachmentsService.createAttachment(
      { supabase: auth.household.supabase, householdId: auth.household.householdId },
      id,
      parsed.data,
    );

    return ok(result, 201);
  });
}
