"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { saveBudgetPlan } from "@/lib/actions/budgets";
import { useServerAction } from "@/lib/useServerAction";
import { formatAmountCents } from "@/lib/format";
import { CategoryIcon } from "@/lib/categoryIcons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Month = { key: string; shortLabel: string; isCurrent: boolean };
type Category = { id: string; name: string };
type ExistingBudget = { categoryId: string; month: string; amountCents: number };

function cellKey(categoryId: string, month: string) {
  return `${categoryId}:${month}`;
}

export function PlanningGrid({
  months,
  categories,
  existingBudgets,
  referenceAverages,
}: {
  months: Month[];
  categories: Category[];
  existingBudgets: ExistingBudget[];
  referenceAverages: Record<string, number>;
}) {
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, string>>({});

  const existingMap = useMemo(
    () => new Map(existingBudgets.map((b) => [cellKey(b.categoryId, b.month), b.amountCents])),
    [existingBudgets],
  );

  const { run, isPending, error } = useServerAction(saveBudgetPlan, {
    onSuccess: () => {
      setEdits({});
      router.refresh();
    },
  });

  function getValue(categoryId: string, month: string): string {
    const key = cellKey(categoryId, month);
    if (key in edits) return edits[key];
    const cents = existingMap.get(key);
    return cents ? (cents / 100).toFixed(2).replace(".", ",") : "";
  }

  function handleChange(categoryId: string, month: string, value: string) {
    setEdits((prev) => ({ ...prev, [cellKey(categoryId, month)]: value }));
  }

  function handleCopyRight(categoryId: string) {
    const values = months.map((m) => getValue(categoryId, m.key));
    const sourceIndex = values.findIndex((v) => v.trim() !== "");
    if (sourceIndex === -1) return;
    const sourceValue = values[sourceIndex];
    setEdits((prev) => {
      const next = { ...prev };
      for (let i = sourceIndex + 1; i < months.length; i++) {
        next[cellKey(categoryId, months[i].key)] = sourceValue;
      }
      return next;
    });
  }

  function handleSave() {
    const entries = Object.entries(edits).map(([key, amount]) => {
      const [categoryId, month] = key.split(":");
      return { categoryId, month, amount };
    });
    if (entries.length === 0) return;
    run(entries);
  }

  const dirtyCount = Object.keys(edits).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 bg-card">Categoria</TableHead>
              <TableHead className="text-right text-muted-foreground">Média</TableHead>
              {months.map((month) => (
                <TableHead key={month.key} className={month.isCurrent ? "text-foreground" : undefined}>
                  {month.shortLabel}
                </TableHead>
              ))}
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.map((category) => (
              <TableRow key={category.id}>
                <TableCell className="sticky left-0 bg-card font-medium text-foreground">
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                      <CategoryIcon name={category.name} className="size-3.5" />
                    </span>
                    {category.name}
                  </span>
                </TableCell>
                <TableCell className="text-right text-xs whitespace-nowrap text-muted-foreground">
                  {referenceAverages[category.id] ? formatAmountCents(referenceAverages[category.id]) : "—"}
                </TableCell>
                {months.map((month) => (
                  <TableCell key={month.key}>
                    <Input
                      inputMode="decimal"
                      placeholder="0,00"
                      className="h-8 w-24"
                      value={getValue(category.id, month.key)}
                      onChange={(e) => handleChange(category.id, month.key, e.target.value)}
                    />
                  </TableCell>
                ))}
                <TableCell>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground"
                    onClick={() => handleCopyRight(category.id)}
                  >
                    Copiar →
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center gap-3">
        <Button type="button" onClick={handleSave} disabled={isPending || dirtyCount === 0}>
          {isPending ? "A guardar..." : dirtyCount > 0 ? `Guardar (${dirtyCount})` : "Guardar"}
        </Button>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}
