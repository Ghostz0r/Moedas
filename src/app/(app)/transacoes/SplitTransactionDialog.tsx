"use client";

import { useState, useTransition } from "react";
import { SplitSquareHorizontal } from "lucide-react";
import { setTransactionSplits } from "@/lib/actions/splits";
import type { SplitInput } from "@/server/services/splits";
import { runServerAction } from "@/lib/runServerAction";
import { formatAmountCents, parseAmountToCents } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Category = { id: string; name: string };
type Row = { categoryId: string; amountRaw: string };

export function SplitTransactionDialog({
  transactionId,
  amountCents,
  categories,
  existingSplits,
}: {
  transactionId: string;
  amountCents: number;
  categories: Category[];
  existingSplits: { categoryId: string; amountCents: number }[];
}) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>(() =>
    existingSplits.length
      ? existingSplits.map((s) => ({
          categoryId: s.categoryId,
          amountRaw: (Math.abs(s.amountCents) / 100).toFixed(2).replace(".", ","),
        }))
      : [
          { categoryId: "", amountRaw: "" },
          { categoryId: "", amountRaw: "" },
        ],
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const totalMagnitude = Math.abs(amountCents);
  const enteredMagnitude = rows.reduce((sum, r) => {
    try {
      return sum + parseAmountToCents(r.amountRaw || "0");
    } catch {
      return sum;
    }
  }, 0);
  const remaining = totalMagnitude - enteredMagnitude;

  function updateRow(index: number, patch: Partial<Row>) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  function addRow() {
    setRows((prev) => [...prev, { categoryId: "", amountRaw: "" }]);
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  function handleSubmit() {
    setError(null);
    if (remaining !== 0) {
      setError("A soma das linhas tem de ser igual ao valor da transação.");
      return;
    }
    const splits: SplitInput[] = rows.map((r) => ({
      categoryId: r.categoryId,
      amountCents: parseAmountToCents(r.amountRaw || "0"),
    }));
    startTransition(async () => {
      const result = await runServerAction(setTransactionSplits, transactionId, splits);
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground"
          aria-label={existingSplits.length ? "Editar divisão" : "Dividir transação"}
          title={existingSplits.length ? "Editar divisão" : "Dividir transação"}
        >
          <SplitSquareHorizontal className="size-4" strokeWidth={2} />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Dividir transação</DialogTitle>
          <DialogDescription>
            Distribua {formatAmountCents(amountCents)} por várias categorias.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          {rows.map((row, i) => (
            <div key={i} className="flex items-center gap-2">
              <Select value={row.categoryId} onValueChange={(v) => updateRow(i, { categoryId: v })}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                value={row.amountRaw}
                onChange={(e) => updateRow(i, { amountRaw: e.target.value })}
                inputMode="decimal"
                placeholder="0,00"
                className="w-24"
              />
              {rows.length > 2 && (
                <Button type="button" variant="ghost" size="sm" onClick={() => removeRow(i)}>
                  ×
                </Button>
              )}
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" className="self-start" onClick={addRow}>
            + Linha
          </Button>

          <p className={`text-xs ${remaining === 0 ? "text-success" : "text-muted-foreground"}`}>
            Restante: {formatAmountCents(remaining)}
          </p>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button type="button" onClick={handleSubmit} disabled={isPending || remaining !== 0}>
            {isPending ? "A guardar..." : "Guardar divisão"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
