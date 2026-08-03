"use client";

import { useMemo, useState } from "react";
import { simulatePayoffPlan, type Debt } from "@/lib/debt";
import { formatAmountCents, parseAmountToCents } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function PayoffSimulator({ debts }: { debts: Debt[] }) {
  const [strategy, setStrategy] = useState<"avalanche" | "snowball">("avalanche");
  const [extraRaw, setExtraRaw] = useState("0");

  const extraCents = useMemo(() => {
    try {
      return Math.max(0, parseAmountToCents(extraRaw || "0"));
    } catch {
      return 0;
    }
  }, [extraRaw]);

  const plan = useMemo(() => simulatePayoffPlan(debts, extraCents, strategy), [debts, extraCents, strategy]);

  const years = Math.floor(plan.months / 12);
  const months = plan.months % 12;
  const durationLabel =
    plan.months >= 600
      ? "nunca (pagamento insuficiente para cobrir os juros)"
      : [years > 0 ? `${years} ano(s)` : null, months > 0 ? `${months} mês(es)` : null]
          .filter(Boolean)
          .join(" e ") || "0 meses";

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-sm font-medium">Simulador de pagamento</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>Estratégia</Label>
            <Select value={strategy} onValueChange={(v) => setStrategy(v as "avalanche" | "snowball")}>
              <SelectTrigger className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="avalanche">Avalanche (maior juro primeiro)</SelectItem>
                <SelectItem value="snowball">Bola de neve (menor saldo primeiro)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Valor extra por mês</Label>
            <Input
              value={extraRaw}
              onChange={(e) => setExtraRaw(e.target.value)}
              inputMode="decimal"
              placeholder="0,00"
              className="w-32"
            />
          </div>
        </div>

        {plan.months >= 600 ? (
          <p className="text-sm text-destructive">
            Com este valor, os pagamentos mínimos não cobrem os juros — a dívida nunca é liquidada. Aumente o valor
            extra.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">Tempo até liquidar tudo</p>
                <p className="text-lg font-semibold text-foreground capitalize">{durationLabel}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Juros totais pagos</p>
                <p className="text-lg font-semibold text-red-600">{formatAmountCents(plan.totalInterestCents)}</p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Ordem de liquidação
              </p>
              <ol className="flex flex-col gap-1 text-sm">
                {plan.payoffOrder.map((p, i) => (
                  <li key={p.id} className="flex items-center justify-between">
                    <span className="text-foreground">
                      {i + 1}. {p.name}
                    </span>
                    <span className="text-muted-foreground">mês {p.month}</span>
                  </li>
                ))}
              </ol>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
