import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { createAccount, deleteAccount } from "@/lib/actions/accounts";
import { ACCOUNT_TYPE_LABELS } from "@/lib/accountTypes";

export default async function ContasPage() {
  const current = await requireHousehold();
  const supabase = await createClient();

  const { data: accounts } = await supabase
    .from("accounts")
    .select("id, name, type, source")
    .eq("household_id", current.householdId)
    .order("created_at", { ascending: true });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-900">Contas</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Contas manuais e sincronizadas do agregado.
        </p>
      </div>

      <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-white">
        {accounts?.length ? (
          accounts.map((account) => (
            <li
              key={account.id}
              className="flex items-center justify-between px-4 py-3"
            >
              <div>
                <p className="text-sm font-medium text-zinc-900">
                  {account.name}
                </p>
                <p className="text-xs text-zinc-400">
                  {ACCOUNT_TYPE_LABELS[account.type as keyof typeof ACCOUNT_TYPE_LABELS]}
                  {account.source === "enablebanking" ? " · sincronizada" : " · manual"}
                </p>
              </div>
              <form action={deleteAccount}>
                <input type="hidden" name="accountId" value={account.id} />
                <button
                  type="submit"
                  className="text-sm text-red-600 hover:text-red-800"
                >
                  Eliminar
                </button>
              </form>
            </li>
          ))
        ) : (
          <li className="px-4 py-6 text-sm text-zinc-400">
            Ainda não tem contas. Adicione uma abaixo.
          </li>
        )}
      </ul>

      <section>
        <h2 className="mb-3 text-sm font-medium text-zinc-700">
          Adicionar conta manual
        </h2>
        <form action={createAccount} className="flex max-w-md flex-col gap-3">
          <input
            type="text"
            name="name"
            required
            placeholder="Nome (ex.: Conta à Ordem CGD)"
            className="rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none"
          />
          <select
            name="type"
            required
            defaultValue="checking"
            className="rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none"
          >
            {Object.entries(ACCOUNT_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="self-start rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Adicionar
          </button>
        </form>
      </section>
    </div>
  );
}
