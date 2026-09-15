"use client";

import { PiggyBank } from "lucide-react";
import { setBudgetRollover } from "@/lib/actions/budgets";
import { useServerAction } from "@/lib/useServerAction";
import { formatAmountCents, formatDate } from "@/lib/format";
import { foldCategoryTotals, type RecurringCandidate } from "@/lib/analytics";
import { CategoryIcon } from "@/lib/categoryIcons";
import { cn } from "@/lib/utils";
import { DistributionBar } from "../dashboard/charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type TrackingRow = {
  categoryId: string;
  categoryName: string;
  amountPlannedCents: number;
  rollover: boolean;
  spentCents: number;
  carryCents: number;
  forecastCents: number | null;
};

export type TrackingPanelProps = {
  month: string;
  isCurrentMonth: boolean;
  rows: TrackingRow[];
  recurring: RecurringCandidate[];
  onGoToPlanear: () => void;
};

export function TrackingPanel({ month, isCurrentMonth, rows, recurring, onGoToPlanear }: TrackingPanelProps) {
  const distribution = foldCategoryTotals(
    rows.filter((r) => r.spentCents > 0).map((r) => ({ label: r.categoryName, value: r.spentCents })),
  );

  return (
    <div className="flex flex-col gap-6">
      {rows.length > 0 ? (
        <>
          <div className="rounded-2xl border border-border/60 bg-card p-6 sm:p-7">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Onde foi o dinheiro</p>
            <div className="mt-4">
              <DistributionBar data={distribution} />
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {rows.map((row) => {
              const effectiveBudget = row.amountPlannedCents + row.carryCents;
              const ratio = effectiveBudget > 0 ? row.spentCents / effectiveBudget : 0;
              const barColor = ratio > 1 ? "bg-destructive" : ratio > 0.8 ? "bg-warning" : "bg-success";
              const atRisk = row.forecastCents !== null && ratio <= 1 && row.forecastCents > effectiveBudget;

              return (
                <div
                  key={row.categoryId}
                  className="flex flex-col gap-3 rounded-xl border border-border/60 bg-card p-4 text-sm shadow-[var(--elev-sm)] dark:border-border"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                      <CategoryIcon name={row.categoryName} className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-base font-medium text-foreground">{row.categoryName}</span>
                    <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                      <RolloverToggle
                        categoryId={row.categoryId}
                        month={month}
                        rollover={row.rollover}
                      />
                      Transportar
                    </label>
                  </div>

                  <div className="flex items-baseline justify-between text-xs text-muted-foreground">
                    <span className={ratio > 1 ? "font-medium text-destructive" : undefined}>
                      {formatAmountCents(row.spentCents)} gasto
                    </span>
                    <span>
                      de {formatAmountCents(effectiveBudget)}
                      {row.carryCents > 0 && (
                        <span className="ml-1 text-success">(+{formatAmountCents(row.carryCents)} transportado)</span>
                      )}
                    </span>
                  </div>

                  <Progress value={Math.min(100, ratio * 100)} className="h-2" indicatorClassName={barColor} />

                  {isCurrentMonth && row.forecastCents !== null && (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      Previsão ao fim do mês: {formatAmountCents(row.forecastCents)}
                      {atRisk && <Badge variant="warning">Risco de exceder</Badge>}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border/60 bg-card py-10 text-center">
          <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
            <PiggyBank className="size-5" strokeWidth={2} />
          </span>
          <div>
            <p className="text-sm font-medium text-foreground">Ainda não tem um plano para este mês</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Defina os valores por categoria no separador Planear para começar a acompanhar.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onGoToPlanear}>
            Ir para Planear
          </Button>
        </div>
      )}

      <div className="rounded-2xl border border-border/60 bg-card p-5">
        <p className="text-sm font-medium text-foreground">Despesas recorrentes detetadas</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Deteção automática com base no histórico dos últimos 6 meses — sem introdução manual necessária.
        </p>
        <div className="mt-4">
          {recurring.length ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Categoria</TableHead>
                    <TableHead>Valor médio</TableHead>
                    <TableHead>Ocorrências</TableHead>
                    <TableHead>Último pagamento</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recurring.map((r) => (
                    <TableRow key={r.key}>
                      <TableCell className="font-medium text-foreground">{r.description}</TableCell>
                      <TableCell className="text-muted-foreground">{r.categoryName ?? "Sem categoria"}</TableCell>
                      <TableCell className="text-destructive">{formatAmountCents(r.averageAmountCents)}</TableCell>
                      <TableCell>{r.occurrences} meses</TableCell>
                      <TableCell>{formatDate(r.lastDate)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Sem despesas recorrentes detetadas ainda — precisa de pelo menos 3 meses de histórico com a mesma
              descrição.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function RolloverToggle({ categoryId, month, rollover }: { categoryId: string; month: string; rollover: boolean }) {
  const { run, isPending } = useServerAction(setBudgetRollover);

  function handleChange(checked: boolean) {
    const formData = new FormData();
    formData.set("categoryId", categoryId);
    formData.set("month", month);
    formData.set("rollover", checked ? "true" : "false");
    run(formData);
  }

  return (
    <Checkbox
      checked={rollover}
      onCheckedChange={(checked) => handleChange(checked === true)}
      disabled={isPending}
      className={cn(isPending && "opacity-50")}
      aria-label="Transportar saldo não gasto para o mês seguinte"
    />
  );
}
