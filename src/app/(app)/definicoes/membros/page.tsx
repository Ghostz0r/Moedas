import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireHousehold } from "@/lib/household";
import { inviteMember, removeMember } from "@/lib/actions/household";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default async function MembrosPage() {
  const current = await requireHousehold();
  const supabase = await createClient();

  const { data: members } = await supabase
    .from("household_members")
    .select("user_id, role, created_at")
    .eq("household_id", current.householdId);

  // household_members only stores user_id — resolve display emails via the
  // admin API (small household, so per-member lookups are fine).
  const admin = createAdminClient();
  const membersWithEmail = await Promise.all(
    (members ?? []).map(async (member) => {
      if (member.user_id === current.userId) {
        return { ...member, email: current.userEmail };
      }
      const { data } = await admin.auth.admin.getUserById(member.user_id);
      return { ...member, email: data.user?.email ?? member.user_id };
    }),
  );

  const { data: pendingInvites } =
    current.role === "owner"
      ? await supabase
          .from("household_invites")
          .select("id, email, expires_at, accepted_at")
          .eq("household_id", current.householdId)
          .is("accepted_at", null)
      : { data: [] };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1>Membros</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Quem tem acesso aos dados deste agregado.
        </p>
      </div>

      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Membros atuais</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {membersWithEmail.map((member) => (
            <div
              key={member.user_id}
              className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium text-foreground">{member.email}</span>
                <Badge variant={member.role === "owner" ? "default" : "secondary"}>
                  {member.role === "owner" ? "proprietário" : "membro"}
                </Badge>
              </div>
              {current.role === "owner" && member.user_id !== current.userId && (
                <ConfirmDeleteDialog
                  action={removeMember}
                  fields={{ userId: member.user_id }}
                  title="Remover membro"
                  description={
                    <>
                      Esta ação remove <strong>{member.email}</strong> do agregado — perde acesso a todos os dados
                      partilhados. Pode voltar a convidar mais tarde.
                    </>
                  }
                  confirmLabel="Remover"
                  pendingLabel="A remover..."
                  trigger={
                    <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                      Remover
                    </Button>
                  }
                />
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {current.role === "owner" && (
        <Card className="max-w-sm">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Convidar novo membro</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={inviteMember} className="flex gap-2">
              <Input type="email" name="email" required placeholder="email@exemplo.pt" className="flex-1" />
              <Button type="submit">Convidar</Button>
            </form>

            {pendingInvites && pendingInvites.length > 0 && (
              <div className="mt-4">
                <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Convites pendentes
                </h3>
                <ul className="text-sm text-foreground">
                  {pendingInvites.map((invite) => (
                    <li key={invite.id}>{invite.email}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
