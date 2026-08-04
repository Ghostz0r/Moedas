import { Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { createAccount, deleteAccount } from "@/lib/actions/accounts";
import { WipeTransactionsDialog } from "./WipeTransactionsDialog";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import { ACCOUNT_TYPE_LABELS } from "@/lib/accountTypes";
import { formatAmountCents } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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

export default async function ContasPage() {
  const current = await requireHousehold();
  const supabase = await createClient();

  const [{ data: accounts }, { data: transactions }] = await Promise.all([
    supabase
      .from("accounts")
      .select("id, name, type, source, opening_balance_cents")
      .eq("household_id", current.householdId)
      .order("created_at", { ascending: true }),
    supabase
      .from("transactions")
      .select("account_id, amount_cents")
      .eq("household_id", current.householdId),
  ]);

  // Balance = opening_balance_cents (an anchor to a known-good real balance,
  // reconciled after Enable Banking syncs / balance-aware CSV imports) plus
  // whatever transaction history is actually on file — see the migration
  // that added the column for why a pure transaction sum isn't enough.
  const balanceByAccount = new Map<string, number>();
  for (const account of accounts ?? []) {
    balanceByAccount.set(account.id, account.opening_balance_cents);
  }
  for (const tx of transactions ?? []) {
    balanceByAccount.set(tx.account_id, (balanceByAccount.get(tx.account_id) ?? 0) + tx.amount_cents);
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1>Contas</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Contas manuais e sincronizadas do agregado.
        </p>
      </div>

      <Card size="sm">
        <CardContent className="divide-y divide-border">
          {accounts?.length ? (
            accounts.map((account) => (
              <div
                key={account.id}
                className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{account.name}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {ACCOUNT_TYPE_LABELS[account.type as keyof typeof ACCOUNT_TYPE_LABELS]}
                    </span>
                    <Badge variant={account.source === "enablebanking" ? "default" : "secondary"}>
                      {account.source === "enablebanking" ? "sincronizada" : "manual"}
                    </Badge>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium text-foreground">
                    {formatAmountCents(balanceByAccount.get(account.id) ?? 0)}
                  </span>
                  <WipeTransactionsDialog accountId={account.id} accountName={account.name} />
                  <ConfirmDeleteDialog
                    action={deleteAccount}
                    fields={{ accountId: account.id }}
                    title="Eliminar conta"
                    description={
                      <>
                        Esta ação elimina permanentemente a conta <strong>{account.name}</strong> e não pode ser
                        desfeita. Certifique-se de que não tem transações associadas que ainda precise.
                      </>
                    }
                    trigger={
                      <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                        Eliminar
                      </Button>
                    }
                  />
                </div>
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Wallet className="size-5" strokeWidth={2} />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">Ainda não tem contas</p>
                <p className="mt-0.5 text-sm text-muted-foreground">Adicione a primeira conta abaixo.</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="max-w-md">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Adicionar conta manual</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createAccount} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name">Nome</Label>
              <Input id="name" name="name" required placeholder="ex.: Conta à Ordem CGD" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="type">Tipo</Label>
              <Select name="type" required defaultValue="checking">
                <SelectTrigger id="type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ACCOUNT_TYPE_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="mt-1 self-start">
              Adicionar
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
