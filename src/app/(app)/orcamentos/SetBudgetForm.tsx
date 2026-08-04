"use client";

import { setBudget } from "@/lib/actions/budgets";
import { useServerAction } from "@/lib/useServerAction";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Category = { id: string; name: string };

export function SetBudgetForm({ month, categories }: { month: string; categories: Category[] }) {
  const { run, isPending, error } = useServerAction(setBudget);

  return (
    <form action={run} className="flex flex-col gap-3">
      <input type="hidden" name="month" value={month} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="categoryId">Categoria</Label>
        <Select name="categoryId" required>
          <SelectTrigger id="categoryId" className="w-full">
            <SelectValue placeholder="Selecione uma categoria" />
          </SelectTrigger>
          <SelectContent>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="amount">Valor planeado</Label>
        <Input id="amount" name="amount" required inputMode="decimal" placeholder="0,00" className="w-32" />
      </div>
      <label className="flex items-center gap-2 text-sm text-foreground">
        <Checkbox name="rollover" />
        Transportar saldo não gasto para o mês seguinte
      </label>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="mt-1 self-start" disabled={isPending}>
        {isPending ? "A guardar..." : "Guardar"}
      </Button>
    </form>
  );
}
