import Link from "next/link";
import { Receipt, SplitSquareHorizontal, Trash2, Undo2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { createTransaction, deleteTransaction } from "@/lib/actions/transactions";
import { clearTransactionSplits } from "@/lib/actions/splits";
import { formatAmountCents, formatDate } from "@/lib/format";
import { ImportarCsv } from "./ImportarCsv";
import { SplitTransactionDialog } from "./SplitTransactionDialog";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CategoryIcon } from "@/lib/categoryIcons";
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
};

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
  const current = await requireHousehold();
  const supabase = await createClient();

  const page = Math.max(1, Number(filters.pagina) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  let query = supabase
    .from("transactions")
    .select(
      "id, date, amount_cents, description, accounts(name), categories(name), transaction_splits(category_id, amount_cents, categories(name))",
      { count: "exact" },
    )
    .eq("household_id", current.householdId);

  if (filters.q) query = query.ilike("description", `%${filters.q}%`);
  if (filters.conta) query = query.eq("account_id", filters.conta);
  if (filters.categoria) query = query.eq("category_id", filters.categoria);
  if (filters.tipo === "despesa") query = query.lt("amount_cents", 0);
  if (filters.tipo === "receita") query = query.gte("amount_cents", 0);
  if (filters.de) query = query.gte("date", filters.de);
  if (filters.ate) query = query.lte("date", filters.ate);

  const [{ data: transactions, count }, { data: accounts }, { data: categories }] = await Promise.all([
    query.order("date", { ascending: false }).range(offset, offset + PAGE_SIZE - 1),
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

  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const hasFilters = Boolean(filters.q || filters.conta || filters.categoria || filters.tipo || filters.de || filters.ate);

  const exportParams = new URLSearchParams();
  if (filters.q) exportParams.set("q", filters.q);
  if (filters.conta) exportParams.set("conta", filters.conta);
  if (filters.categoria) exportParams.set("categoria", filters.categoria);
  if (filters.tipo) exportParams.set("tipo", filters.tipo);
  if (filters.de) exportParams.set("de", filters.de);
  if (filters.ate) exportParams.set("ate", filters.ate);
  const exportHref = `/api/export/transacoes${exportParams.toString() ? `?${exportParams.toString()}` : ""}`;

  function pageHref(targetPage: number): string {
    const params = new URLSearchParams(exportParams);
    if (targetPage > 1) params.set("pagina", String(targetPage));
    const qs = params.toString();
    return `/transacoes${qs ? `?${qs}` : ""}`;
  }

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

      <Card size="sm">
        <CardContent className="divide-y divide-border">
          {transactions?.length ? (
            transactions.map((tx) => {
              const account = tx.accounts as unknown as { name: string } | null;
              const category = tx.categories as unknown as { name: string } | null;
              const splits = tx.transaction_splits as unknown as
                | { category_id: string; amount_cents: number; categories: { name: string } | null }[]
                | null;
              const isSplit = (splits?.length ?? 0) > 0;
              const categoryLabel = isSplit
                ? splits!.map((s) => s.categories?.name ?? "—").join(", ")
                : category?.name;

              return (
                <div
                  key={tx.id}
                  className="group -mx-(--card-spacing) flex items-center justify-between gap-3 rounded-md px-(--card-spacing) py-3 transition-colors duration-150 ease-out first:-mt-1 last:-mb-1 hover:bg-muted/50"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      {isSplit ? (
                        <SplitSquareHorizontal className="size-4" strokeWidth={2} />
                      ) : (
                        <CategoryIcon name={category?.name} className="size-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {tx.description || category?.name || "Sem descrição"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatDate(tx.date)} · {account?.name}
                        {categoryLabel ? ` · ${isSplit ? "Dividida: " : ""}${categoryLabel}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={
                        tx.amount_cents < 0
                          ? "text-sm font-medium text-foreground"
                          : "text-sm font-medium text-success"
                      }
                    >
                      {tx.amount_cents < 0 ? "" : "+"}
                      {formatAmountCents(tx.amount_cents)}
                    </span>
                    <div className="flex items-center gap-1 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100">
                      <SplitTransactionDialog
                        transactionId={tx.id}
                        amountCents={tx.amount_cents}
                        categories={categories ?? []}
                        existingSplits={
                          splits?.map((s) => ({ categoryId: s.category_id, amountCents: s.amount_cents })) ?? []
                        }
                      />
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
                            <strong>{tx.description || category?.name || "sem descrição"}</strong> de{" "}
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
            <form action={createTransaction} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="accountId">Conta</Label>
                <Select name="accountId" required>
                  <SelectTrigger id="accountId" className="w-full">
                    <SelectValue placeholder="Selecione uma conta" />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="categoryId">Categoria</Label>
                <Select name="categoryId">
                  <SelectTrigger id="categoryId" className="w-full">
                    <SelectValue placeholder="Sem categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories?.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name} ({category.type === "income" ? "receita" : "despesa"})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-3">
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label htmlFor="kind">Tipo</Label>
                  <Select name="kind" defaultValue="expense">
                    <SelectTrigger id="kind" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="expense">Despesa</SelectItem>
                      <SelectItem value="income">Receita</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="amount">Valor</Label>
                  <Input
                    id="amount"
                    type="text"
                    name="amount"
                    required
                    inputMode="decimal"
                    placeholder="0,00"
                    className="w-28"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="date">Data</Label>
                  <Input
                    id="date"
                    type="date"
                    name="date"
                    required
                    defaultValue={new Date().toISOString().slice(0, 10)}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="description">Descrição</Label>
                <Input id="description" type="text" name="description" placeholder="Opcional" />
              </div>

              <Button type="submit" className="mt-1 self-start">
                Registar
              </Button>
            </form>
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
