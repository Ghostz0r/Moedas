import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { createGoal, addContribution, deleteGoal } from "@/lib/actions/goals";
import { formatAmountCents, formatDate } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default async function ObjetivosPage() {
  const current = await requireHousehold();
  const supabase = await createClient();

  const { data: goals } = await supabase
    .from("savings_goals")
    .select("id, name, target_amount_cents, current_amount_cents, target_date")
    .eq("household_id", current.householdId)
    .order("created_at", { ascending: true });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Objetivos</h1>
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
            const daysLeft = goal.target_date
              ? Math.ceil((new Date(goal.target_date).getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
              : null;

            return (
              <Card key={goal.id} size="sm">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between text-sm font-medium">
                    {goal.name}
                    {reached && <span className="text-emerald-600">Atingido 🎉</span>}
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <div>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-medium text-foreground">{formatAmountCents(goal.current_amount_cents)}</span>
                      <span className="text-muted-foreground">de {formatAmountCents(goal.target_amount_cents)}</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full ${reached ? "bg-emerald-500" : "bg-primary"}`}
                        style={{ width: `${Math.min(100, ratio * 100)}%` }}
                      />
                    </div>
                    {goal.target_date && (
                      <p className="mt-1.5 text-xs text-muted-foreground">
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
                    <form action={deleteGoal}>
                      <input type="hidden" name="goalId" value={goal.id} />
                      <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
                        Eliminar
                      </Button>
                    </form>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card size="sm">
          <CardContent>
            <p className="text-sm text-muted-foreground">Ainda não tem objetivos de poupança.</p>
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
