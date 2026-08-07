import * as ImagePicker from "expo-image-picker";
import { supabase } from "./supabase";
import { apiFetch } from "./apiClient";
import type { Attachment, Me } from "../api/types";

const BUCKET = "transaction-attachments";

async function uploadPickedAsset(transactionId: string, asset: ImagePicker.ImagePickerAsset): Promise<Attachment> {
  const me = await apiFetch<Me>("/api/v1/me");
  const fileName = asset.fileName ?? `anexo-${Date.now()}.jpg`;
  const contentType = asset.mimeType ?? "image/jpeg";
  const storagePath = `${me.householdId}/${transactionId}/${Date.now()}-${fileName}`;

  const response = await fetch(asset.uri);
  const blob = await response.blob();

  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(storagePath, blob, { contentType });
  if (uploadError) {
    throw new Error("Não foi possível enviar o ficheiro.");
  }

  const sizeBytes = asset.fileSize ?? blob.size;
  const { id } = await apiFetch<{ id: string }>(`/api/v1/transactions/${transactionId}/attachments`, {
    method: "POST",
    body: JSON.stringify({ storagePath, fileName, contentType, sizeBytes }),
  });

  return { id, transactionId, storagePath, fileName, contentType, sizeBytes, createdAt: new Date().toISOString() };
}

export async function pickAttachmentFromLibrary(transactionId: string): Promise<Attachment | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error("Permissão de acesso às fotos negada.");
  }

  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
  if (result.canceled || !result.assets[0]) return null;

  return uploadPickedAsset(transactionId, result.assets[0]);
}

export async function captureAttachmentPhoto(transactionId: string): Promise<Attachment | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error("Permissão de acesso à câmara negada.");
  }

  const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
  if (result.canceled || !result.assets[0]) return null;

  return uploadPickedAsset(transactionId, result.assets[0]);
}

export async function deleteAttachment(attachmentId: string): Promise<void> {
  await apiFetch(`/api/v1/attachments/${attachmentId}`, { method: "DELETE" });
}

// The bucket is private, so a signed URL (short-lived, per view) is the
// only way to actually display an attachment — a plain getPublicUrl()
// would 400/403 without one.
export async function getAttachmentSignedUrl(storagePath: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(storagePath, 60 * 10);
  if (error) return null;
  return data.signedUrl;
}
