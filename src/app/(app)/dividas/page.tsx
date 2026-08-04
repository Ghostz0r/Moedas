import { HandCoins, Landmark } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { setDebtInfo } from "@/lib/actions/accounts";
import { createPersonalDebt, recordPersonalDebtPayment, deletePersonalDebt } from "@/lib/actions/personalDebts";
import { DEBT_ACCOUNT_TYPES, ACCOUNT_TYPE_LABELS } from "@/lib/accountTypes";
import { formatAmountCents } from "@/lib/format";
import type { Debt } from "@/lib/debt";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PayoffSimulator } from "./PayoffSimulator";

// PT-PT decimal display — `(cents / 100).toString()` would render "19.99"
// (JS's fixed period), not the "19,99" the rest of the app uses.
function centsToDecimalInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export default async function DividasPage() {
  const current = await requireHousehold();
  const supabase = await createClient();

  const [{ data: accounts }, { data: transactions }, { data: personalDebts }] = await Promise.all([
    supabase
      .from("accounts")
      .select("id, name, type, interest_rate_bps, minimum_payment_cents, opening_balance_cents")
      .eq("household_id", current.householdId)
      .in("type", DEBT_ACCOUNT_TYPES)
      .order("name"),
    supabase
      .from("transactions")
      .select("account_id, amount_cents")
      .eq("household_id", current.householdId),
    supabase
      .from("personal_debts")
      .select("id, counterparty, direction, principal_cents, balance_cents, interest_rate_bps, minimum_payment_cents, notes, settled_at")
      .eq("household_id", current.householdId)
      .order("created_at", { ascending: false }),
  ]);

  // See /contas for why opening_balance_cents seeds the running total.
  const balanceByAccount = new Map<string, number>();
  for (const account of accounts ?? []) {
    balanceByAccount.set(account.id, account.opening_balance_cents);
  }
  for (const tx of transactions ?? []) {
    balanceByAccount.set(tx.account_id, (balanceByAccount.get(tx.account_id) ?? 0) + tx.amount_cents);
  }

  const debtAccounts = (accounts ?? []).map((a) => ({
    ...a,
    balanceCents: Math.max(0, -(balanceByAccount.get(a.id) ?? 0)),
  }));

  const weOwe = (personalDebts ?? []).filter((d) => d.direction === "devemos");
  const owedToUs = (personalDebts ?? []).filter((d) => d.direction === "devem_nos");

  const accountDebts: Debt[] = debtAccounts
    .filter((a) => a.interest_rate_bps != null && a.minimum_payment_cents != null && a.balanceCents > 0)
    .map((a) => ({
      id: a.id,
      name: a.name,
      balanceCents: a.balanceCents,
      interestRateBps: a.interest_rate_bps!,
      minimumPaymentCents: a.minimum_payment_cents!,
    }));

  const personalOwedDebts: Debt[] = weOwe
    .filter((d) => d.balance_cents > 0)
    .map((d) => ({
      id: d.id,
      name: d.counterparty,
      balanceCents: d.balance_cents,
      interestRateBps: d.interest_rate_bps,
      minimumPaymentCents: d.minimum_payment_cents,
    }));

  const readyDebts = [...accountDebts, ...personalOwedDebts];

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1>Dívidas</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Cartões de crédito, empréstimos e dívidas pessoais — defina a taxa de juro e o pagamento mínimo para
          simular a liquidação.
        </p>
      </div>

      {debtAccounts.length === 0 ? (
        <Card size="sm">
          <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Landmark className="size-5" strokeWidth={2} />
            </span>
            <div>
              <p className="text-sm font-medium text-foreground">Sem contas de dívida bancárias</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Crie uma conta do tipo &ldquo;Cartão de crédito&rdquo; ou &ldquo;Empréstimo&rdquo; em Contas — ou
                registe uma dívida pessoal abaixo.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Contas de dívida</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {debtAccounts.map((account) => (
              <div key={account.id} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">{account.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {ACCOUNT_TYPE_LABELS[account.type as keyof typeof ACCOUNT_TYPE_LABELS]} ·{" "}
                    <span className="text-destructive">{formatAmountCents(-account.balanceCents)}</span> em dívida
                  </p>
                </div>
                <form action={setDebtInfo} className="flex items-end gap-2">
                  <input type="hidden" name="accountId" value={account.id} />
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`rate-${account.id}`} className="text-xs">
                      Taxa anual (%)
                    </Label>
                    <Input
                      id={`rate-${account.id}`}
                      name="interestRate"
                      defaultValue={account.interest_rate_bps != null ? centsToDecimalInput(account.interest_rate_bps) : ""}
                      placeholder="19,99"
                      inputMode="decimal"
                      className="w-24"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`min-${account.id}`} className="text-xs">
                      Pag. mínimo
                    </Label>
                    <Input
                      id={`min-${account.id}`}
                      name="minimumPayment"
                      defaultValue={
                        account.minimum_payment_cents != null ? centsToDecimalInput(account.minimum_payment_cents) : ""
                      }
                      placeholder="0,00"
                      inputMode="decimal"
                      className="w-24"
                    />
                  </div>
                  <Button type="submit" variant="outline" size="sm">
                    Guardar
                  </Button>
                </form>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Dívidas pessoais</CardTitle>
          <p className="text-xs text-muted-foreground">
            Dinheiro emprestado ou pedido emprestado a uma pessoa — sem conta bancária associada.
          </p>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {weOwe.length === 0 && owedToUs.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                <HandCoins className="size-5" strokeWidth={2} />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">Ainda não tem dívidas pessoais registadas</p>
                <p className="mt-0.5 text-sm text-muted-foreground">Registe uma abaixo.</p>
              </div>
            </div>
          ) : (
            [...weOwe, ...owedToUs].map((debt) => (
              <div key={debt.id} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-foreground">{debt.counterparty}</p>
                    <Badge variant={debt.direction === "devemos" ? "destructive" : "outline"}>
                      {debt.direction === "devemos" ? "Devemos" : "Devem-nos"}
                    </Badge>
                    {debt.settled_at && <Badge variant="secondary">Liquidada</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatAmountCents(debt.balance_cents)} de {formatAmountCents(debt.principal_cents)}
                    {debt.interest_rate_bps > 0 ? ` · ${centsToDecimalInput(debt.interest_rate_bps)}% ao ano` : ""}
                    {debt.notes ? ` · ${debt.notes}` : ""}
                  </p>
                  {debt.principal_cents > 0 && (
                    <Progress
                      value={Math.min(100, Math.max(0, (1 - debt.balance_cents / debt.principal_cents) * 100))}
                      size="sm"
                      className="mt-1.5 w-40"
                      indicatorClassName={debt.settled_at ? "bg-success" : "bg-primary"}
                    />
                  )}
                </div>
                {!debt.settled_at && (
                  <div className="flex items-end gap-2">
                    <form action={recordPersonalDebtPayment} className="flex items-end gap-2">
                      <input type="hidden" name="debtId" value={debt.id} />
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor={`pay-${debt.id}`} className="text-xs">
                          Registar pagamento
                        </Label>
                        <Input id={`pay-${debt.id}`} name="amount" placeholder="0,00" inputMode="decimal" className="w-24" />
                      </div>
                      <Button type="submit" variant="outline" size="sm">
                        Registar
                      </Button>
                    </form>
                    <ConfirmDeleteDialog
                      action={deletePersonalDebt}
                      fields={{ debtId: debt.id }}
                      title="Eliminar dívida pessoal"
                      description={
                        <>
                          Esta ação elimina permanentemente a dívida com <strong>{debt.counterparty}</strong> e o
                          histórico de pagamentos registado, e não pode ser desfeita.
                        </>
                      }
                      trigger={
                        <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
                          Eliminar
                        </Button>
                      }
                    />
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="max-w-md">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Nova dívida pessoal</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createPersonalDebt} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="counterparty">Pessoa</Label>
              <Input id="counterparty" name="counterparty" required placeholder="ex.: João" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="direction">Direção</Label>
              <Select name="direction" defaultValue="devemos">
                <SelectTrigger id="direction" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="devemos">Nós devemos</SelectItem>
                  <SelectItem value="devem_nos">Devem-nos a nós</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="principal">Valor</Label>
              <Input id="principal" name="principal" required inputMode="decimal" placeholder="0,00" className="w-32" />
            </div>
            <div className="flex gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="interestRate">Taxa anual % (opcional)</Label>
                <Input id="interestRate" name="interestRate" inputMode="decimal" placeholder="0" className="w-28" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="minimumPayment">Pag. mínimo (opcional)</Label>
                <Input id="minimumPayment" name="minimumPayment" inputMode="decimal" placeholder="0,00" className="w-28" />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="notes">Notas (opcional)</Label>
              <Input id="notes" name="notes" placeholder="ex.: para o carro" />
            </div>
            <Button type="submit" className="mt-1 self-start">
              Registar dívida
            </Button>
          </form>
        </CardContent>
      </Card>

      {readyDebts.length > 0 && <PayoffSimulator debts={readyDebts} />}
    </div>
  );
}
