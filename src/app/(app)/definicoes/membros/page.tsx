import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { inviteMember, removeMember } from "@/lib/actions/household";

export default async function MembrosPage() {
  const current = await requireHousehold();
  const supabase = await createClient();

  const { data: members } = await supabase
    .from("household_members")
    .select("user_id, role, created_at")
    .eq("household_id", current.householdId);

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
        <h1 className="text-2xl font-semibold text-zinc-900">Membros</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Quem tem acesso aos dados deste agregado.
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-medium text-zinc-700">
          Membros atuais
        </h2>
        <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-white">
          {members?.map((member) => (
            <li
              key={member.user_id}
              className="flex items-center justify-between px-4 py-3"
            >
              <div className="text-sm">
                <span className="font-medium text-zinc-900">
                  {member.user_id === current.userId
                    ? current.userEmail
                    : member.user_id}
                </span>
                <span className="ml-2 text-zinc-400">
                  {member.role === "owner" ? "proprietário" : "membro"}
                </span>
              </div>
              {current.role === "owner" && member.user_id !== current.userId && (
                <form action={removeMember}>
                  <input type="hidden" name="userId" value={member.user_id} />
                  <button
                    type="submit"
                    className="text-sm text-red-600 hover:text-red-800"
                  >
                    Remover
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>

      {current.role === "owner" && (
        <section>
          <h2 className="mb-3 text-sm font-medium text-zinc-700">
            Convidar novo membro
          </h2>
          <form action={inviteMember} className="flex max-w-sm gap-2">
            <input
              type="email"
              name="email"
              required
              placeholder="email@exemplo.pt"
              className="flex-1 rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
            >
              Convidar
            </button>
          </form>

          {pendingInvites && pendingInvites.length > 0 && (
            <div className="mt-4">
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-400">
                Convites pendentes
              </h3>
              <ul className="text-sm text-zinc-600">
                {pendingInvites.map((invite) => (
                  <li key={invite.id}>{invite.email}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
