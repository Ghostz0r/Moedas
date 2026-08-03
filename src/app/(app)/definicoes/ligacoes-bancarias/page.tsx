import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { startBankConnection, syncBankConnection } from "@/lib/actions/bankConnections";
import { listAspsps } from "@/lib/enablebanking/client";
import { formatDate } from "@/lib/format";

const CONNECTION_STATUS_LABELS: Record<string, string> = {
  pending: "pendente",
  active: "ativa",
  expired: "expirada",
  revoked: "revogada",
};

export default async function LigacoesBancariasPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; sucesso?: string }>;
}) {
  const { erro, sucesso } = await searchParams;
  const current = await requireHousehold();
  const supabase = await createClient();

  const { data: connections } = await supabase
    .from("bank_connections")
    .select("id, institution_id, status, consent_expires_at, accounts(id, name)")
    .eq("household_id", current.householdId)
    .order("created_at", { ascending: false });

  let aspsps: { name: string; country: string }[] = [];
  let aspspError: string | null = null;
  try {
    aspsps = await listAspsps("PT");
  } catch (err) {
    aspspError =
      err instanceof Error
        ? err.message
        : "Não foi possível obter a lista de bancos.";
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-900">
          Ligações bancárias
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Sincronização automática via Enable Banking (Open Banking).
        </p>
      </div>

      {erro && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {erro}
        </p>
      )}
      {sucesso && (
        <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
          Conta ligada com sucesso.
        </p>
      )}

      <section>
        <h2 className="mb-3 text-sm font-medium text-zinc-700">
          Ligações existentes
        </h2>
        <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-white">
          {connections?.length ? (
            connections.map((conn) => {
              const accounts = conn.accounts as unknown as { id: string; name: string }[];
              return (
                <li key={conn.id} className="px-4 py-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-zinc-900">
                        {conn.institution_id}
                      </p>
                      <p className="text-xs text-zinc-400">
                        {CONNECTION_STATUS_LABELS[conn.status] ?? conn.status}
                        {conn.consent_expires_at
                          ? ` · válido até ${formatDate(conn.consent_expires_at)}`
                          : ""}
                        {accounts?.length ? ` · ${accounts.length} conta(s)` : ""}
                      </p>
                    </div>
                    {conn.status === "active" && (
                      <form action={syncBankConnection}>
                        <input type="hidden" name="bankConnectionId" value={conn.id} />
                        <button
                          type="submit"
                          className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
                        >
                          Sincronizar agora
                        </button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })
          ) : (
            <li className="px-4 py-6 text-sm text-zinc-400">
              Ainda não tem ligações bancárias.
            </li>
          )}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-medium text-zinc-700">
          Ligar uma nova conta
        </h2>

        {aspspError ? (
          <p className="max-w-md text-sm text-zinc-400">
            A integração com o Enable Banking ainda não está configurada
            ({aspspError}).
          </p>
        ) : (
          <form action={startBankConnection} className="flex max-w-md gap-2">
            <select
              name="aspspName"
              required
              className="flex-1 rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none"
            >
              {aspsps.map((aspsp) => (
                <option key={aspsp.name} value={aspsp.name}>
                  {aspsp.name}
                </option>
              ))}
            </select>
            <input type="hidden" name="aspspCountry" value="PT" />
            <button
              type="submit"
              className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
            >
              Ligar
            </button>
          </form>
        )}

        <p className="mt-3 max-w-md text-xs text-zinc-400">
          Vai ser reencaminhado para o site do banco para autorizar o acesso.
          A autorização é válida por 90 dias — depois disso terá de a renovar
          aqui.
        </p>
      </section>
    </div>
  );
}
