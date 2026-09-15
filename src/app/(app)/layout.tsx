import Link from "next/link";
import { Bell, ChevronDown, Menu, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { signOut } from "@/lib/actions/household";
import { getAlerts } from "@/lib/alerts";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AppNavLinks, type NavLink } from "@/components/AppNav";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const NAV_LINKS: NavLink[] = [
  { href: "/dashboard", label: "Painel" },
  { href: "/contas", label: "Contas" },
  { href: "/transacoes", label: "Transações" },
  { href: "/planeamento", label: "Planeamento" },
  { href: "/objetivos", label: "Objetivos" },
  { href: "/dividas", label: "Dívidas" },
];

const ALERT_DOT_CLASS = {
  critical: "bg-destructive",
  warning: "bg-warning",
  info: "bg-success",
} as const;

const SETTINGS_LINKS: NavLink[] = [
  { href: "/definicoes/membros", label: "Membros" },
  { href: "/definicoes/ligacoes-bancarias", label: "Bancos" },
  { href: "/definicoes/regras-categorias", label: "Regras de categorização" },
  { href: "/definicoes/receita-esperada", label: "Receita esperada" },
];

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const current = await requireHousehold();
  const supabase = await createClient();
  const alerts = await getAlerts(supabase, current.householdId);
  const initial = current.userEmail.charAt(0).toUpperCase() || "?";

  return (
    <div className="app-backdrop flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-7">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_2px_8px_-2px_color-mix(in_srgb,var(--primary)_60%,transparent)]">
                <Wallet className="size-4" strokeWidth={2.25} />
              </span>
              <span className="text-[15px] font-semibold tracking-tight text-foreground">
                {process.env.NEXT_PUBLIC_APP_NAME ?? "Moedas"}
              </span>
            </Link>

            {/* Desktop nav — hidden below lg, replaced by the hamburger menu. */}
            <AppNavLinks links={NAV_LINKS} className="hidden lg:flex" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="hidden text-muted-foreground lg:inline-flex">
                  Definições
                  <ChevronDown className="size-3.5 opacity-60" />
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
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative text-muted-foreground" aria-label="Notificações">
                  <Bell className="size-[18px]" strokeWidth={1.9} />
                  {alerts.length > 0 && (
                    <span className="absolute top-2 right-2 flex size-[7px] rounded-full bg-destructive ring-2 ring-card" />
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

            <span className="mx-1 hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />

            {/* User menu — profile identity + sign out, the realistic
                equivalent of an account switcher given this app's one
                household per user model (no multi-household to switch
                between yet). */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-9 gap-2 px-1.5 pr-2.5">
                  <span className="flex size-7 items-center justify-center rounded-full bg-primary/12 text-[11px] font-semibold text-primary ring-1 ring-primary/15">
                    {initial}
                  </span>
                  <span className="hidden max-w-32 truncate text-sm text-muted-foreground md:inline">
                    {current.userEmail}
                  </span>
                  <ChevronDown className="hidden size-3.5 opacity-60 md:inline" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <p className="text-xs text-muted-foreground">Sessão iniciada como</p>
                  <p className="truncate text-sm font-medium text-foreground">{current.userEmail}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/definicoes/membros">Membros do agregado</Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <form action={signOut}>
                  <DropdownMenuItem asChild>
                    <button type="submit" className="w-full text-left">
                      Sair
                    </button>
                  </DropdownMenuItem>
                </form>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Mobile menu — every link, collapsed behind a hamburger below lg. */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="text-muted-foreground lg:hidden" aria-label="Menu">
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
