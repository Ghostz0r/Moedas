import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { createTransaction, deleteTransaction } from "@/lib/actions/transactions";
import { clearTransactionSplits } from "@/lib/actions/splits";
import { formatAmountCents, formatDate } from "@/lib/format";
import { ImportarCsv } from "./ImportarCsv";
import { SplitTransactionDialog } from "./SplitTransactionDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default async function TransacoesPage() {
  const current = await requireHousehold();
  const supabase = await createClient();

  const [{ data: transactions }, { data: accounts }, { data: categories }] =
    await Promise.all([
      supabase
        .from("transactions")
        .select(
          "id, date, amount_cents, description, accounts(name), categories(name), transaction_splits(category_id, amount_cents, categories(name))",
        )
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
        <h1 className="text-2xl font-semibold text-foreground">Transações</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Últimos 50 movimentos do agregado.
        </p>
      </div>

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
                  className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {tx.description || category?.name || "Sem descrição"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(tx.date)} · {account?.name}
                      {categoryLabel ? ` · ${isSplit ? "Dividida: " : ""}${categoryLabel}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={
                        tx.amount_cents < 0
                          ? "text-sm font-medium text-red-600"
                          : "text-sm font-medium text-emerald-700"
                      }
                    >
                      {formatAmountCents(tx.amount_cents)}
                    </span>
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
                        <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground">
                          Remover divisão
                        </Button>
                      </form>
                    )}
                    <form action={deleteTransaction}>
                      <input type="hidden" name="transactionId" value={tx.id} />
                      <Button
                        type="submit"
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground hover:text-destructive"
                      >
                        Eliminar
                      </Button>
                    </form>
                  </div>
                </div>
              );
            })
          ) : (
            <p className="py-2 text-sm text-muted-foreground">Ainda não há transações.</p>
          )}
        </CardContent>
      </Card>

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
