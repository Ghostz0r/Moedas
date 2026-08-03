import Link from "next/link";
import { requireHousehold } from "@/lib/household";
import { signOut } from "@/lib/actions/household";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const current = await requireHousehold();

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-8">
            <span className="text-lg font-semibold text-zinc-900">Moedas</span>
            <nav className="flex gap-6 text-sm text-zinc-600">
              <Link href="/dashboard" className="hover:text-zinc-900">
                Painel
              </Link>
              <Link href="/contas" className="hover:text-zinc-900">
                Contas
              </Link>
              <Link href="/transacoes" className="hover:text-zinc-900">
                Transações
              </Link>
              <Link href="/definicoes/membros" className="hover:text-zinc-900">
                Membros
              </Link>
              <Link
                href="/definicoes/ligacoes-bancarias"
                className="hover:text-zinc-900"
              >
                Bancos
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-zinc-500">{current.userEmail}</span>
            <form action={signOut}>
              <button
                type="submit"
                className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
              >
                Sair
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">
        {children}
      </main>
    </div>
  );
}
