import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { setDebtInfo } from "@/lib/actions/accounts";
import { DEBT_ACCOUNT_TYPES, ACCOUNT_TYPE_LABELS } from "@/lib/accountTypes";
import { formatAmountCents } from "@/lib/format";
import type { Debt } from "@/lib/debt";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PayoffSimulator } from "./PayoffSimulator";

export default async function DividasPage() {
  const current = await requireHousehold();
  const supabase = await createClient();

  const [{ data: accounts }, { data: transactions }] = await Promise.all([
    supabase
      .from("accounts")
      .select("id, name, type, interest_rate_bps, minimum_payment_cents")
      .eq("household_id", current.householdId)
      .in("type", DEBT_ACCOUNT_TYPES)
      .order("name"),
    supabase
      .from("transactions")
      .select("account_id, amount_cents")
      .eq("household_id", current.householdId),
  ]);

  const balanceByAccount = new Map<string, number>();
  for (const tx of transactions ?? []) {
    balanceByAccount.set(tx.account_id, (balanceByAccount.get(tx.account_id) ?? 0) + tx.amount_cents);
  }

  const debtAccounts = (accounts ?? []).map((a) => ({
    ...a,
    balanceCents: Math.max(0, -(balanceByAccount.get(a.id) ?? 0)),
  }));

  const readyDebts: Debt[] = debtAccounts
    .filter((a) => a.interest_rate_bps != null && a.minimum_payment_cents != null && a.balanceCents > 0)
    .map((a) => ({
      id: a.id,
      name: a.name,
      balanceCents: a.balanceCents,
      interestRateBps: a.interest_rate_bps!,
      minimumPaymentCents: a.minimum_payment_cents!,
    }));

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Dívidas</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Cartões de crédito e empréstimos — defina a taxa de juro e o pagamento mínimo para simular a liquidação.
        </p>
      </div>

      {debtAccounts.length === 0 ? (
        <Card size="sm">
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Sem contas de dívida. Crie uma conta do tipo &ldquo;Cartão de crédito&rdquo; ou &ldquo;Empréstimo&rdquo;
              em Contas.
            </p>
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
                    <span className="text-red-600">{formatAmountCents(-account.balanceCents)}</span> em dívida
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
                      defaultValue={account.interest_rate_bps != null ? (account.interest_rate_bps / 100).toString() : ""}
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
                        account.minimum_payment_cents != null ? (account.minimum_payment_cents / 100).toFixed(2).replace(".", ",") : ""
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

      {readyDebts.length > 0 && <PayoffSimulator debts={readyDebts} />}
    </div>
  );
}
