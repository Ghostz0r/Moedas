import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { createTransaction, deleteTransaction } from "@/lib/actions/transactions";
import { formatAmountCents, formatDate } from "@/lib/format";
import { ImportarCsv } from "./ImportarCsv";

export default async function TransacoesPage() {
  const current = await requireHousehold();
  const supabase = await createClient();

  const [{ data: transactions }, { data: accounts }, { data: categories }] =
    await Promise.all([
      supabase
        .from("transactions")
        .select("id, date, amount_cents, description, accounts(name), categories(name)")
        .eq("household_id", current.householdId)
        .order("date", { ascending: false })
        .limit(50),
      supabase
        .from("accounts")
        .select("id, name")
        .eq("household_id", current.householdId)
        .order("name"),
      supabase
        .from("categories")
        .select("id, name, type")
        .eq("household_id", current.householdId)
        .order("name"),
    ]);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-900">Transações</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Últimos 50 movimentos do agregado.
        </p>
      </div>

      <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-white">
        {transactions?.length ? (
          transactions.map((tx) => {
            const account = tx.accounts as unknown as { name: string } | null;
            const category = tx.categories as unknown as { name: string } | null;
            return (
              <li
                key={tx.id}
                className="flex items-center justify-between px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-zinc-900">
                    {tx.description || category?.name || "Sem descrição"}
                  </p>
                  <p className="text-xs text-zinc-400">
                    {formatDate(tx.date)} · {account?.name}
                    {category ? ` · ${category.name}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span
                    className={
                      tx.amount_cents < 0
                        ? "text-sm font-medium text-red-600"
                        : "text-sm font-medium text-green-700"
                    }
                  >
                    {formatAmountCents(tx.amount_cents)}
                  </span>
                  <form action={deleteTransaction}>
                    <input type="hidden" name="transactionId" value={tx.id} />
                    <button
                      type="submit"
                      className="text-xs text-zinc-400 hover:text-red-600"
                    >
                      Eliminar
                    </button>
                  </form>
                </div>
              </li>
            );
          })
        ) : (
          <li className="px-4 py-6 text-sm text-zinc-400">
            Ainda não há transações.
          </li>
        )}
      </ul>

      <section>
        <h2 className="mb-3 text-sm font-medium text-zinc-700">
          Registar transação
        </h2>
        {accounts?.length ? (
          <form
            action={createTransaction}
            className="flex max-w-md flex-col gap-3"
          >
            <select
              name="accountId"
              required
              className="rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none"
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>

            <select
              name="categoryId"
              className="rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none"
            >
              <option value="">Sem categoria</option>
              {categories?.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name} ({category.type === "income" ? "receita" : "despesa"})
                </option>
              ))}
            </select>

            <div className="flex gap-3">
              <select
                name="kind"
                defaultValue="expense"
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none"
              >
                <option value="expense">Despesa</option>
                <option value="income">Receita</option>
              </select>
              <input
                type="text"
                name="amount"
                required
                inputMode="decimal"
                placeholder="0,00"
                className="w-32 rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none"
              />
              <input
                type="date"
                name="date"
                required
                defaultValue={new Date().toISOString().slice(0, 10)}
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none"
              />
            </div>

            <input
              type="text"
              name="description"
              placeholder="Descrição (opcional)"
              className="rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none"
            />

            <button
              type="submit"
              className="self-start rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
            >
              Registar
            </button>
          </form>
        ) : (
          <p className="text-sm text-zinc-400">
            Crie primeiro uma conta em{" "}
            <a href="/contas" className="underline">
              Contas
            </a>
            .
          </p>
        )}
      </section>

      {accounts?.length ? (
        <section>
          <h2 className="mb-3 text-sm font-medium text-zinc-700">
            Importar extrato (CSV)
          </h2>
          <ImportarCsv accounts={accounts} />
        </section>
      ) : null}
    </div>
  );
}
