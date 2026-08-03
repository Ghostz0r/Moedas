import Link from "next/link";
import { Bell, Menu } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { signOut } from "@/lib/actions/household";
import { getAlerts } from "@/lib/alerts";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const NAV_LINKS = [
  { href: "/dashboard", label: "Painel" },
  { href: "/contas", label: "Contas" },
  { href: "/transacoes", label: "Transações" },
  { href: "/orcamentos", label: "Orçamentos" },
  { href: "/objetivos", label: "Objetivos" },
  { href: "/dividas", label: "Dívidas" },
];

const ALERT_DOT_CLASS = {
  critical: "bg-red-500",
  warning: "bg-amber-500",
  info: "bg-emerald-500",
} as const;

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
  const supabase = await createClient();
  const alerts = await getAlerts(supabase, current.householdId);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-8">
            <span className="text-lg font-semibold text-foreground">Moedas</span>

            {/* Desktop nav — hidden below lg, replaced by the hamburger menu. */}
            <nav className="hidden items-center gap-1 text-sm lg:flex">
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

          <div className="flex items-center gap-1.5 sm:gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative text-muted-foreground">
                  <Bell className="size-4" />
                  {alerts.length > 0 && (
                    <span className="absolute top-1 right-1 flex size-2 rounded-full bg-red-500" />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel>Alertas</DropdownMenuLabel>
                {alerts.length ? (
                  alerts.map((alert) => (
                    <DropdownMenuItem key={alert.id} asChild>
                      <Link href={alert.href} className="flex items-start gap-2">
                        <span className={`mt-1 size-1.5 shrink-0 rounded-full ${ALERT_DOT_CLASS[alert.severity]}`} />
                        <span className="text-sm">{alert.message}</span>
                      </Link>
                    </DropdownMenuItem>
                  ))
                ) : (
                  <p className="px-2 py-1.5 text-sm text-muted-foreground">Sem alertas de momento.</p>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <ThemeToggle />
            <span className="hidden text-sm text-muted-foreground md:inline">{current.userEmail}</span>
            <form action={signOut}>
              <Button type="submit" variant="outline" size="sm">
                Sair
              </Button>
            </form>

            {/* Mobile menu — every link, collapsed behind a hamburger below lg. */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="text-muted-foreground lg:hidden">
                  <Menu className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {NAV_LINKS.map((link) => (
                  <DropdownMenuItem key={link.href} asChild>
                    <Link href={link.href}>{link.label}</Link>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                {SETTINGS_LINKS.map((link) => (
                  <DropdownMenuItem key={link.href} asChild>
                    <Link href={link.href}>{link.label}</Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
