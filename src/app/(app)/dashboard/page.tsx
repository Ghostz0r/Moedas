import { requireHousehold } from "@/lib/household";

export default async function DashboardPage() {
  const current = await requireHousehold();

  return (
    <div>
      <h1 className="text-2xl font-semibold text-zinc-900">
        Olá, {current.householdName || "bem-vindo"}
      </h1>
      <p className="mt-2 text-sm text-zinc-500">
        O painel de contas, transações e orçamentos está a ser construído.
      </p>
    </div>
  );
}
