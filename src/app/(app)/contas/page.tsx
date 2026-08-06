import { Wallet } from "lucide-react";
import { deleteAccount } from "@/lib/actions/accounts";
import { apiFetch } from "@/lib/apiClient";
import type { AccountWithBalance } from "@/server/services/accounts";
import { WipeTransactionsDialog } from "./WipeTransactionsDialog";
import { CreateAccountForm } from "./CreateAccountForm";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import { ACCOUNT_TYPE_LABELS } from "@/lib/accountTypes";
import { formatAmountCents } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function ContasPage() {
  // Fetched through the internal API (GET /api/v1/accounts) instead of
  // querying Supabase directly — see the "Second API client" section of
  // the api-mobile plan. The write actions below (create/delete/wipe/
  // setDebtInfo) don't have Route Handlers yet (Phase 1 scoped mobile/API
  // to read-only accounts), so they still call the service layer directly.
  const accounts = await apiFetch<AccountWithBalance[]>("/api/v1/accounts");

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
                className="flex flex-col gap-3 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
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
                    {formatAmountCents(account.balanceCents)}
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
          <CreateAccountForm />
        </CardContent>
      </Card>
    </div>
  );
}
