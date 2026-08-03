import Link from "next/link";
import { requireHousehold } from "@/lib/household";
import { signOut } from "@/lib/actions/household";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const NAV_LINKS = [
  { href: "/dashboard", label: "Painel" },
  { href: "/contas", label: "Contas" },
  { href: "/transacoes", label: "Transações" },
  { href: "/orcamentos", label: "Orçamentos" },
];

const SETTINGS_LINKS = [
  { href: "/definicoes/membros", label: "Membros" },
  { href: "/definicoes/ligacoes-bancarias", label: "Bancos" },
  { href: "/definicoes/regras-categorias", label: "Regras de categorização" },
];

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const current = await requireHousehold();

  return (
    <div className="flex min-h-screen flex-col bg-muted/40">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-8">
            <span className="text-lg font-semibold text-foreground">Moedas</span>
            <nav className="flex items-center gap-1 text-sm">
              {NAV_LINKS.map((link) => (
                <Button key={link.href} asChild variant="ghost" size="sm" className="text-muted-foreground">
                  <Link href={link.href}>{link.label}</Link>
                </Button>
              ))}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="text-muted-foreground">
                    Definições
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {SETTINGS_LINKS.map((link) => (
                    <DropdownMenuItem key={link.href} asChild>
                      <Link href={link.href}>{link.label}</Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">{current.userEmail}</span>
            <form action={signOut}>
              <Button type="submit" variant="outline" size="sm">
                Sair
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        {children}
      </main>
    </div>
  );
}
