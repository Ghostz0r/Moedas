import { createAdminClient } from "@/lib/supabase/admin";
import { AcceptInviteForm } from "./AcceptInviteForm";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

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
    <div className="flex flex-1 items-center justify-center bg-muted/40 px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Moedas</CardTitle>
          {isValid && (
            <CardDescription>
              Foi convidado para o agregado como <strong>{invite.email}</strong>.
              Clique na hiperligação recebida por email antes de definir a
              palavra-passe.
            </CardDescription>
          )}
        </CardHeader>
        <CardContent>
          {isValid ? (
            <AcceptInviteForm token={token} />
          ) : (
            <p className="text-sm text-destructive">
              Este convite é inválido ou já expirou. Peça ao proprietário do
              agregado para enviar um novo convite.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
