import { PartyPopper, Target } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { createGoal, addContribution, deleteGoal } from "@/lib/actions/goals";
import { formatAmountCents, formatDate } from "@/lib/format";
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";

// Best-effort monthly pace from a goal's whole lifetime (current amount over
// months since creation) — the only contribution history we have without a
// dedicated ledger table. Used purely for the "estimated completion" hint.
function monthsBetween(from: Date, to: Date): number {
  return Math.max(
    1,
    (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth()),
  );
}

export default async function ObjetivosPage() {
  const current = await requireHousehold();
  const supabase = await createClient();

  const { data: goals } = await supabase
    .from("savings_goals")
    .select("id, name, target_amount_cents, current_amount_cents, target_date, created_at")
    .eq("household_id", current.householdId)
    .order("created_at", { ascending: true });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1>Objetivos</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Metas de poupança de longo prazo, à parte dos orçamentos mensais.
        </p>
      </div>

      {goals?.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {goals.map((goal) => {
            const ratio = goal.target_amount_cents > 0 ? goal.current_amount_cents / goal.target_amount_cents : 0;
            const reached = ratio >= 1;
            const today = new Date();
            const remaining = Math.max(0, goal.target_amount_cents - goal.current_amount_cents);
            const daysLeft = goal.target_date
              ? Math.ceil((new Date(goal.target_date).getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
              : null;

            // Monthly pace + estimated completion, from lifetime progress —
            // a motivational hint, not a precise forecast.
            const monthsElapsed = monthsBetween(new Date(goal.created_at), today);
            const monthlyPace = goal.current_amount_cents / monthsElapsed;
            const monthsToGo = !reached && monthlyPace > 0 ? Math.ceil(remaining / monthlyPace) : null;
            const estimatedDate =
              monthsToGo !== null ? new Date(today.getFullYear(), today.getMonth() + monthsToGo, 1) : null;

            return (
              <Card key={goal.id} size="sm" interactive className="gap-4">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between text-sm font-medium">
                    <span className="flex items-center gap-2">
                      <span
                        className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${reached ? "bg-success/12 text-success" : "bg-primary/10 text-primary"}`}
                      >
                        {reached ? <PartyPopper className="size-4" /> : <Target className="size-4" />}
                      </span>
                      {goal.name}
                    </span>
                    {reached && <span className="text-success">Atingido</span>}
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <div>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-lg font-semibold text-foreground">
                        {formatAmountCents(goal.current_amount_cents)}
                      </span>
                      <span className="text-muted-foreground">de {formatAmountCents(goal.target_amount_cents)}</span>
                    </div>
                    <Progress
                      value={ratio * 100}
                      className="mt-2"
                      indicatorClassName={reached ? "bg-success" : "bg-primary"}
                    />
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      {!reached && <span>Faltam {formatAmountCents(remaining)}</span>}
                      {!reached && estimatedDate && (
                        <span>
                          · previsto para{" "}
                          {estimatedDate.toLocaleDateString("pt-PT", { month: "long", year: "numeric" })} ao ritmo
                          atual
                        </span>
                      )}
                    </div>
                    {goal.target_date && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Meta: {formatDate(goal.target_date)}
                        {daysLeft !== null && daysLeft >= 0 ? ` · faltam ${daysLeft} dias` : ""}
                        {daysLeft !== null && daysLeft < 0 && !reached ? " · prazo passado" : ""}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <form action={addContribution} className="flex flex-1 items-center gap-2">
                      <input type="hidden" name="goalId" value={goal.id} />
                      <Input name="amount" inputMode="decimal" placeholder="0,00" className="h-8 flex-1" />
                      <Button type="submit" variant="outline" size="sm">
                        + Adicionar
                      </Button>
                    </form>
                    <ConfirmDeleteDialog
                      action={deleteGoal}
                      fields={{ goalId: goal.id }}
                      title="Eliminar objetivo"
                      description={
                        <>
                          Esta ação elimina permanentemente o objetivo <strong>{goal.name}</strong> e o progresso
                          registado, e não pode ser desfeita.
                        </>
                      }
                      trigger={
                        <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
                          Eliminar
                        </Button>
                      }
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card size="sm">
          <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Target className="size-5" strokeWidth={2} />
            </span>
            <div>
              <p className="text-sm font-medium text-foreground">Ainda não tem objetivos de poupança</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Crie o primeiro objetivo abaixo — férias, um fundo de emergência, ou o que precisar.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="max-w-md">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Novo objetivo</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createGoal} className="flex flex-col gap-3">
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
            <Button type="submit" className="mt-1 self-start">
              Criar objetivo
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
