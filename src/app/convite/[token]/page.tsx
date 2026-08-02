import { createAdminClient } from "@/lib/supabase/admin";
import { AcceptInviteForm } from "./AcceptInviteForm";

export default async function AcceptInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const admin = createAdminClient();
  const { data: invite } = await admin
    .from("household_invites")
    .select("email, expires_at, accepted_at")
    .eq("token", token)
    .single();

  const isValid =
    invite && !invite.accepted_at && new Date(invite.expires_at) > new Date();

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm rounded-lg border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="mb-1 text-xl font-semibold text-zinc-900">Moedas</h1>

        {isValid ? (
          <>
            <p className="mb-6 text-sm text-zinc-500">
              Foi convidado para o agregado como <strong>{invite.email}</strong>.
              Clique na hiperligação recebida por email antes de definir a
              palavra-passe.
            </p>
            <AcceptInviteForm token={token} />
          </>
        ) : (
          <p className="text-sm text-red-700">
            Este convite é inválido ou já expirou. Peça ao proprietário do
            agregado para enviar um novo convite.
          </p>
        )}
      </div>
    </div>
  );
}
