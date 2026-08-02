import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { formatAmountCents } from "@/lib/format";

function currentMonthRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

export default async function DashboardPage() {
  const current = await requireHousehold();
  const supabase = await createClient();
  const { start, end } = currentMonthRange();

  const [{ data: accounts }, { data: allTransactions }, { data: monthExpenses }] =
    await Promise.all([
      supabase
        .from("accounts")
        .select("id, name")
        .eq("household_id", current.householdId),
      supabase
        .from("transactions")
        .select("account_id, amount_cents")
        .eq("household_id", current.householdId),
      supabase
        .from("transactions")
        .select("amount_cents, categories(name)")
        .eq("household_id", current.householdId)
        .lt("amount_cents", 0)
        .gte("date", start)
        .lt("date", end),
    ]);

  const balanceByAccount = new Map<string, number>();
  for (const tx of allTransactions ?? []) {
    balanceByAccount.set(
      tx.account_id,
      (balanceByAccount.get(tx.account_id) ?? 0) + tx.amount_cents,
    );
  }

  const spendByCategory = new Map<string, number>();
  for (const tx of monthExpenses ?? []) {
    const category = tx.categories as unknown as { name: string } | null;
    const label = category?.name ?? "Sem categoria";
    spendByCategory.set(label, (spendByCategory.get(label) ?? 0) + tx.amount_cents);
  }
  const sortedSpend = [...spendByCategory.entries()].sort((a, b) => a[1] - b[1]);
  const totalMonthSpend = sortedSpend.reduce((sum, [, cents]) => sum + cents, 0);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-900">
          {current.householdName}
        </h1>
        <p className="mt-1 text-sm text-zinc-500">Resumo financeiro</p>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-medium text-zinc-700">Saldo por conta</h2>
        <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-white">
          {accounts?.length ? (
            accounts.map((account) => (
              <li
                key={account.id}
                className="flex items-center justify-between px-4 py-3"
              >
                <span className="text-sm text-zinc-900">{account.name}</span>
                <span className="text-sm font-medium text-zinc-900">
                  {formatAmountCents(balanceByAccount.get(account.id) ?? 0)}
                </span>
              </li>
            ))
          ) : (
            <li className="px-4 py-6 text-sm text-zinc-400">
              Ainda não tem contas.
            </li>
          )}
        </ul>
      </section>

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-sm font-medium text-zinc-700">
            Gastos por categoria (mês atual)
          </h2>
          <span className="text-sm font-medium text-red-600">
            {formatAmountCents(totalMonthSpend)}
          </span>
        </div>
        <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-white">
          {sortedSpend.length ? (
            sortedSpend.map(([label, cents]) => (
              <li
                key={label}
                className="flex items-center justify-between px-4 py-3"
              >
                <span className="text-sm text-zinc-900">{label}</span>
                <span className="text-sm text-red-600">
                  {formatAmountCents(cents)}
                </span>
              </li>
            ))
          ) : (
            <li className="px-4 py-6 text-sm text-zinc-400">
              Sem despesas registadas este mês.
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
