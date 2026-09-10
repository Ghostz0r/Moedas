import Link from "next/link";
import { Fragment } from "react";
import { ArrowDown, ArrowUp, Receipt, SplitSquareHorizontal, Trash2, Undo2 } from "lucide-react";
import { deleteTransaction } from "@/lib/actions/transactions";
import { clearTransactionSplits } from "@/lib/actions/splits";
import { apiFetch } from "@/lib/apiClient";
import type { TransactionRow } from "@/server/services/transactions";
import type { AccountWithBalance } from "@/server/services/accounts";
import { formatAmountCents, formatDate } from "@/lib/format";
import { ImportarCsv } from "./ImportarCsv";
import { SplitTransactionDialog } from "./SplitTransactionDialog";
import { CreateTransactionForm } from "./CreateTransactionForm";
import { InlineCategorySelect } from "./InlineCategorySelect";
import { CreateRuleFromTransactionDialog } from "./CreateRuleFromTransactionDialog";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PAGE_SIZE = 50;

type SearchParams = {
  q?: string;
  conta?: string;
  categoria?: string;
  tipo?: string;
  de?: string;
  ate?: string;
  pagina?: string;
  sort?: string;
  dir?: string;
};

const SORTABLE_COLUMNS = ["date", "description", "amount_cents"] as const;
type SortColumn = (typeof SORTABLE_COLUMNS)[number];
const SORT_LABELS: Record<SortColumn, string> = {
  date: "Data",
  description: "Descrição",
  amount_cents: "Valor",
};
// Default direction when a column is first clicked — newest/largest first
// for date & amount, alphabetical for description.
const SORT_DEFAULT_DIR: Record<SortColumn, "asc" | "desc"> = {
  date: "desc",
  description: "asc",
  amount_cents: "desc",
};

// Builds a "YYYY-MM-DD" string from a Date's own local fields — never via
// toISOString()/toLocaleDateString() on a date-only value, which parses as
// UTC midnight but formats in local time and silently shifts the day
// backward on a non-UTC server (see src/lib/month.ts for the same pattern).
function localDateKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function dayGroupLabel(dateKey: string, todayKey: string, yesterdayKey: string): string {
  if (dateKey === todayKey) return "Hoje";
  if (dateKey === yesterdayKey) return "Ontem";
  const [y, m, d] = dateKey.split("-").map(Number);
  const label = new Intl.DateTimeFormat("pt-PT", { weekday: "long", day: "numeric", month: "long" }).format(
    new Date(y, m - 1, d),
  );
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export default async function TransacoesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const rawFilters = await searchParams;
  // Radix Select submits a real value even for the "Todas"/"Todos" option
  // (it can't submit an empty string), so treat that sentinel as "no filter".
  const filters: SearchParams = Object.fromEntries(
    Object.entries(rawFilters).filter(([, v]) => v && v !== "__all__"),
  );

  const page = Math.max(1, Number(filters.pagina) || 1);

  // Whitelist the sort column before it's sent to the API — never pass a
  // raw query param straight through (the API whitelists it again too,
  // server-side, but keep this local check since it also drives the sort
  // link UI's active/direction state below).
  const sortColumn: SortColumn = (SORTABLE_COLUMNS as readonly string[]).includes(filters.sort ?? "")
    ? (filters.sort as SortColumn)
    : "date";
  const sortAscending = filters.dir === "asc";

  // Fetched through the internal API instead of querying Supabase directly
  // — see the "Second API client" section of the api-mobile plan.
  const txParams = new URLSearchParams();
  if (filters.q) txParams.set("q", filters.q);
  if (filters.conta) txParams.set("accountId", filters.conta);
  if (filters.categoria) txParams.set("categoryId", filters.categoria);
  if (filters.tipo === "despesa") txParams.set("type", "expense");
  if (filters.tipo === "receita") txParams.set("type", "income");
  if (filters.de) txParams.set("from", filters.de);
  if (filters.ate) txParams.set("to", filters.ate);
  txParams.set("sort", sortColumn);
  txParams.set("dir", sortAscending ? "asc" : "desc");
  txParams.set("page", String(page));
  txParams.set("pageSize", String(PAGE_SIZE));

  const [{ items: transactions, total: count }, accounts, categories] = await Promise.all([
    apiFetch<{ items: TransactionRow[]; page: number; pageSize: number; total: number }>(
      `/api/v1/transactions?${txParams.toString()}`,
    ),
    apiFetch<AccountWithBalance[]>("/api/v1/accounts"),
    apiFetch<{ id: string; name: string; type: string; parentId: string | null }[]>("/api/v1/categories"),
  ]);

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const hasFilters = Boolean(filters.q || filters.conta || filters.categoria || filters.tipo || filters.de || filters.ate);

  const exportParams = new URLSearchParams();
  if (filters.q) exportParams.set("q", filters.q);
  if (filters.conta) exportParams.set("conta", filters.conta);
  if (filters.categoria) exportParams.set("categoria", filters.categoria);
  if (filters.tipo) exportParams.set("tipo", filters.tipo);
  if (filters.de) exportParams.set("de", filters.de);
  if (filters.ate) exportParams.set("ate", filters.ate);
  const exportHref = `/api/export/transacoes${exportParams.toString() ? `?${exportParams.toString()}` : ""}`;

  // Base for in-page navigation (pagination + sort links) — same filters as
  // the export params, plus the current sort, minus the page number.
  const baseParams = new URLSearchParams(exportParams);
  if (filters.sort) baseParams.set("sort", filters.sort);
  if (filters.dir) baseParams.set("dir", filters.dir);

  function pageHref(targetPage: number): string {
    const params = new URLSearchParams(baseParams);
    if (targetPage > 1) params.set("pagina", String(targetPage));
    const qs = params.toString();
    return `/transacoes${qs ? `?${qs}` : ""}`;
  }

  // Clicking an already-active column flips direction; clicking a new
  // column starts at that column's natural default direction. Always
  // drops `pagina` (rebuilt from baseParams only), so changing sort
  // implicitly returns to page 1.
  function sortHref(column: SortColumn): string {
    const params = new URLSearchParams(baseParams);
    const isActive = sortColumn === column;
    const nextDir = isActive ? (sortAscending ? "desc" : "asc") : SORT_DEFAULT_DIR[column];
    params.set("sort", column);
    params.set("dir", nextDir);
    const qs = params.toString();
    return `/transacoes${qs ? `?${qs}` : ""}`;
  }

  // Day-group headers only make sense when the list is actually ordered by
  // date — sorting by description/amount would produce a meaningless,
  // constantly-flickering set of single-row "groups" otherwise.
  const groupByDay = sortColumn === "date";
  const now = new Date();
  const todayKey = localDateKey(now);
  const yesterdayKey = localDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-end justify-between">
        <div>
          <h1>Transações</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {count ?? 0} movimento(s){hasFilters ? " (filtrados)" : " do agregado"}.
          </p>
        </div>
        <Button asChild variant="outline">
          <a href={exportHref}>Exportar CSV</a>
        </Button>
      </div>

      <Card size="sm">
        <CardContent>
          <form method="get" className="flex flex-wrap items-end gap-3">
            <div className="flex min-w-40 flex-1 flex-col gap-1.5">
              <Label htmlFor="q">Descrição</Label>
              <Input id="q" name="q" defaultValue={filters.q ?? ""} placeholder="Pesquisar..." />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="conta">Conta</Label>
              <Select name="conta" defaultValue={filters.conta ?? "__all__"}>
                <SelectTrigger id="conta" className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Todas</SelectItem>
                  {accounts?.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="categoria">Categoria</Label>
              <Select name="categoria" defaultValue={filters.categoria ?? "__all__"}>
                <SelectTrigger id="categoria" className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Todas</SelectItem>
                  {categories?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tipo">Tipo</Label>
              <Select name="tipo" defaultValue={filters.tipo ?? "__all__"}>
                <SelectTrigger id="tipo" className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Todos</SelectItem>
                  <SelectItem value="despesa">Despesa</SelectItem>
                  <SelectItem value="receita">Receita</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="de">De</Label>
              <Input id="de" type="date" name="de" defaultValue={filters.de ?? ""} className="w-36" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ate">Até</Label>
              <Input id="ate" type="date" name="ate" defaultValue={filters.ate ?? ""} className="w-36" />
            </div>
            <Button type="submit">Filtrar</Button>
            {hasFilters && (
              <Button asChild variant="ghost">
                <Link href="/transacoes">Limpar</Link>
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      <div className="flex items-center gap-4 px-1 text-xs">
        <span className="font-medium tracking-wide text-muted-foreground uppercase">Ordenar por</span>
        {SORTABLE_COLUMNS.map((col) => {
          const isActive = sortColumn === col;
          return (
            <Link
              key={col}
              href={sortHref(col)}
              className={cn(
                "flex items-center gap-1 font-medium transition-colors hover:text-foreground",
                isActive ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {SORT_LABELS[col]}
              {isActive &&
                (sortAscending ? (
                  <ArrowUp className="size-3" strokeWidth={2.25} />
                ) : (
                  <ArrowDown className="size-3" strokeWidth={2.25} />
                ))}
            </Link>
          );
        })}
      </div>

      <Card size="sm">
        <CardContent>
          {transactions?.length ? (
            transactions.map((tx, i) => {
              const isSplit = tx.splits.length > 0;
              const categoryLabel = isSplit
                ? tx.splits.map((s) => s.categoryName ?? "—").join(", ")
                : tx.categoryName;
              const showDayHeader = groupByDay && (i === 0 || transactions[i - 1].date !== tx.date);

              return (
                <Fragment key={tx.id}>
                  {showDayHeader && (
                    <div
                      className={cn(
                        "px-1 pb-1.5 text-xs font-semibold text-muted-foreground",
                        i === 0 ? "pt-0" : "pt-4",
                      )}
                    >
                      {dayGroupLabel(tx.date, todayKey, yesterdayKey)}
                    </div>
                  )}
                  <div className="group -mx-(--card-spacing) flex items-center justify-between gap-3 rounded-md border-b border-border/70 px-(--card-spacing) py-3 transition-colors duration-150 ease-out last:border-b-0 hover:bg-muted/50">
                    <div className="flex min-w-0 items-center gap-3">
                      {isSplit ? (
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <SplitSquareHorizontal className="size-4" strokeWidth={2} />
                        </span>
                      ) : (
                        <InlineCategorySelect
                          transactionId={tx.id}
                          categoryId={tx.categoryId}
                          categoryName={tx.categoryName}
                          categories={categories ?? []}
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {tx.description || tx.categoryName || "Sem descrição"}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {formatDate(tx.date)} · {tx.accountName}
                          {categoryLabel ? ` · ${isSplit ? "Dividida: " : ""}${categoryLabel}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={
                          tx.amountCents < 0
                            ? "text-sm font-medium text-foreground"
                            : "text-sm font-medium text-success"
                        }
                      >
                        {tx.amountCents < 0 ? "" : "+"}
                        {formatAmountCents(tx.amountCents)}
                      </span>
                      <div className="flex items-center gap-1 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100">
                        <SplitTransactionDialog
                          transactionId={tx.id}
                          amountCents={tx.amountCents}
                          categories={categories ?? []}
                          existingSplits={tx.splits.map((s) => ({ categoryId: s.categoryId, amountCents: s.amountCents }))}
                        />
                        {!isSplit && (
                          <CreateRuleFromTransactionDialog
                            description={tx.description}
                            categoryId={tx.categoryId}
                            categories={categories ?? []}
                          />
                        )}
                        {isSplit && (
                        <form action={clearTransactionSplits}>
                          <input type="hidden" name="transactionId" value={tx.id} />
                          <Button
                            type="submit"
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground"
                            aria-label="Remover divisão"
                            title="Remover divisão"
                          >
                            <Undo2 className="size-4" strokeWidth={2} />
                          </Button>
                        </form>
                      )}
                      <ConfirmDeleteDialog
                        action={deleteTransaction}
                        fields={{ transactionId: tx.id }}
                        title="Eliminar transação"
                        description={
                          <>
                            Esta ação elimina permanentemente a transação{" "}
                            <strong>{tx.description || tx.categoryName || "sem descrição"}</strong> de{" "}
                            {formatDate(tx.date)} e não pode ser desfeita.
                          </>
                        }
                        trigger={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:text-destructive"
                            aria-label="Eliminar transação"
                            title="Eliminar transação"
                          >
                            <Trash2 className="size-4" strokeWidth={2} />
                          </Button>
                        }
                      />
                    </div>
                  </div>
                </div>
                </Fragment>
              );
            })
          ) : (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Receipt className="size-5" strokeWidth={2} />
              </span>
              <p className="text-sm font-medium text-foreground">
                {hasFilters ? "Sem transações para estes filtros" : "Ainda não há transações"}
              </p>
              {hasFilters && (
                <Link href="/transacoes" className="text-sm text-primary underline-offset-4 hover:underline">
                  Limpar filtros
                </Link>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Página {page} de {totalPages}
          </span>
          <div className="flex gap-1">
            {page > 1 && (
              <Button asChild variant="outline" size="sm">
                <Link href={pageHref(page - 1)}>← Anterior</Link>
              </Button>
            )}
            {page < totalPages && (
              <Button asChild variant="outline" size="sm">
                <Link href={pageHref(page + 1)}>Seguinte →</Link>
              </Button>
            )}
          </div>
        </div>
      )}

      <Card className="max-w-md">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Registar transação</CardTitle>
        </CardHeader>
        <CardContent>
          {accounts?.length ? (
            <CreateTransactionForm accounts={accounts} categories={categories ?? []} />
          ) : (
            <p className="text-sm text-muted-foreground">
              Crie primeiro uma conta em{" "}
              <a href="/contas" className="underline">
                Contas
              </a>
              .
            </p>
          )}
        </CardContent>
      </Card>

      {accounts?.length ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Importar extrato (CSV)</CardTitle>
          </CardHeader>
          <CardContent>
            <ImportarCsv accounts={accounts} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
