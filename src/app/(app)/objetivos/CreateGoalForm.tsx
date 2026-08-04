"use client";

import { createGoal } from "@/lib/actions/goals";
import { useServerAction } from "@/lib/useServerAction";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CreateGoalForm() {
  const { run, isPending, error } = useServerAction(createGoal);

  return (
    <form action={run} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Nome</Label>
        <Input id="name" name="name" required placeholder="ex.: Férias em agosto" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="targetAmount">Valor alvo</Label>
        <Input id="targetAmount" name="targetAmount" required inputMode="decimal" placeholder="0,00" className="w-32" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="targetDate">Data alvo (opcional)</Label>
        <Input id="targetDate" name="targetDate" type="date" className="w-40" />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="mt-1 self-start" disabled={isPending}>
        {isPending ? "A criar..." : "Criar objetivo"}
      </Button>
    </form>
  );
}
