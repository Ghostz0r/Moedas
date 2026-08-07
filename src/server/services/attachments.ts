import "server-only";
import { ServiceError } from "@/server/http";
import type { ServiceContext } from "@/server/services/transactions";

const BUCKET = "transaction-attachments";

export type Attachment = {
  id: string;
  transactionId: string;
  storagePath: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
};

function mapAttachment(row: {
  id: string;
  transaction_id: string;
  storage_path: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  created_at: string;
}): Attachment {
  return {
    id: row.id,
    transactionId: row.transaction_id,
    storagePath: row.storage_path,
    fileName: row.file_name,
    contentType: row.content_type,
    sizeBytes: row.size_bytes,
    createdAt: row.created_at,
  };
}

export async function listAttachments(ctx: ServiceContext, transactionId: string): Promise<Attachment[]> {
  const { data, error } = await ctx.supabase
    .from("transaction_attachments")
    .select("id, transaction_id, storage_path, file_name, content_type, size_bytes, created_at")
    .eq("transaction_id", transactionId)
    .eq("household_id", ctx.householdId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new ServiceError("Não foi possível obter os anexos.", 500);
  }

  return (data ?? []).map(mapAttachment);
}

export type CreateAttachmentInput = {
  storagePath: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
};

// The file itself is uploaded directly to Storage by the client (mobile
// already holds an authenticated session and the storage RLS policies
// grant the same household-membership access every other table has) —
// this just records the metadata row once the upload succeeds.
export async function createAttachment(ctx: ServiceContext, transactionId: string, input: CreateAttachmentInput) {
  const { data: transaction } = await ctx.supabase
    .from("transactions")
    .select("id")
    .eq("id", transactionId)
    .eq("household_id", ctx.householdId)
    .single();

  if (!transaction) {
    throw new ServiceError("Transação não encontrada.", 404);
  }

  const { data, error } = await ctx.supabase
    .from("transaction_attachments")
    .insert({
      household_id: ctx.householdId,
      transaction_id: transactionId,
      storage_path: input.storagePath,
      file_name: input.fileName,
      content_type: input.contentType,
      size_bytes: input.sizeBytes,
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new ServiceError("Não foi possível guardar o anexo.", 500);
  }

  return { id: data.id };
}

export async function deleteAttachment(ctx: ServiceContext, attachmentId: string) {
  const { data: attachment } = await ctx.supabase
    .from("transaction_attachments")
    .select("storage_path")
    .eq("id", attachmentId)
    .eq("household_id", ctx.householdId)
    .single();

  if (!attachment) {
    throw new ServiceError("Anexo não encontrado.", 404);
  }

  const { error: storageError } = await ctx.supabase.storage.from(BUCKET).remove([attachment.storage_path]);
  if (storageError) {
    throw new ServiceError("Não foi possível eliminar o ficheiro.", 500);
  }

  const { error } = await ctx.supabase
    .from("transaction_attachments")
    .delete()
    .eq("id", attachmentId)
    .eq("household_id", ctx.householdId);

  if (error) {
    throw new ServiceError("Não foi possível eliminar o anexo.", 500);
  }

  return { id: attachmentId };
}
