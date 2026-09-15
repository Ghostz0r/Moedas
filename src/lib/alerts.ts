import "server-only";
import type { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export type Alert = {
  id: string;
  severity: "info" | "warning" | "critical";
  message: string;
  href: string;
};

function currentMonthRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

// Computed fresh on every navigation (no persisted "seen" state) — a
// lightweight glanceable indicator, not a source of truth. Budget spend here
// ignores transaction splits/rollover for simplicity; Planeamento's
// Acompanhar tab is the authoritative view for those.
export async function getAlerts(supabase: SupabaseServerClient, householdId: string): Promise<Alert[]> {
  const { start, end } = currentMonthRange();
  const alerts: Alert[] = [];

  const [{ data: budgets }, { data: monthExpenses }, { data: categories }, { data: connections }, { data: goals }] =
    await Promise.all([
      supabase
        .from("budgets")
        .select("category_id, amount_planned_cents")
        .eq("household_id", householdId)
        .eq("month", start),
      supabase
        .from("transactions")
        .select("category_id, amount_cents")
        .eq("household_id", householdId)
        .lt("amount_cents", 0)
        .gte("date", start)
        .lt("date", end),
      supabase.from("categories").select("id, name").eq("household_id", householdId),
      supabase
        .from("bank_connections")
        .select("id, institution_id, consent_expires_at")
        .eq("household_id", householdId)
        .eq("status", "active"),
      supabase
        .from("savings_goals")
        .select("id, name, target_amount_cents, current_amount_cents")
        .eq("household_id", householdId),
    ]);

  const spentByCategory = new Map<string, number>();
  for (const tx of monthExpenses ?? []) {
    if (!tx.category_id) continue;
    spentByCategory.set(tx.category_id, (spentByCategory.get(tx.category_id) ?? 0) + -tx.amount_cents);
  }
  const categoryNames = new Map((categories ?? []).map((c) => [c.id, c.name]));

  for (const budget of budgets ?? []) {
    if (budget.amount_planned_cents <= 0) continue;
    const spent = spentByCategory.get(budget.category_id) ?? 0;
    const ratio = spent / budget.amount_planned_cents;
    const name = categoryNames.get(budget.category_id) ?? "categoria";
    if (ratio >= 1) {
      alerts.push({
        id: `budget-${budget.category_id}`,
        severity: "critical",
        message: `Orçamento de ${name} excedido este mês.`,
        href: "/planeamento?vista=acompanhar",
      });
    } else if (ratio >= 0.9) {
      alerts.push({
        id: `budget-${budget.category_id}`,
        severity: "warning",
        message: `Orçamento de ${name} a ${Math.round(ratio * 100)}%.`,
        href: "/planeamento?vista=acompanhar",
      });
    }
  }

  const in14Days = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  for (const conn of connections ?? []) {
    if (!conn.consent_expires_at) continue;
    if (new Date(conn.consent_expires_at) <= in14Days) {
      alerts.push({
        id: `bank-${conn.id}`,
        severity: "warning",
        message: `Ligação a ${conn.institution_id} expira brevemente.`,
        href: "/definicoes/ligacoes-bancarias",
      });
    }
  }

  for (const goal of goals ?? []) {
    if (goal.target_amount_cents > 0 && goal.current_amount_cents >= goal.target_amount_cents) {
      alerts.push({
        id: `goal-${goal.id}`,
        severity: "info",
        message: `Objetivo "${goal.name}" atingido! 🎉`,
        href: "/objetivos",
      });
    }
  }

  const severityRank: Record<Alert["severity"], number> = { critical: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
}
