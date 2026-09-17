import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { resolveMonth } from "@/lib/month";
import { getPlanningData } from "@/server/services/planning";
import { PlaneamentoTabs } from "./PlaneamentoTabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default async function PlaneamentoPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; vista?: string }>;
}) {
  const { mes, vista } = await searchParams;
  const current = await requireHousehold();
  const supabase = await createClient();
  const month = resolveMonth(mes);

  const initialTab = vista === "planear" || vista === "acompanhar" ? vista : month.isCurrent ? "acompanhar" : "planear";

  const data = await getPlanningData(
    { supabase, householdId: current.householdId },
    { monthParam: mes, incomeCategoryId: current.incomeCategoryId },
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1>Planeamento</h1>
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="ghost" size="icon" aria-label="Mês anterior">
            <Link href={`/planeamento?mes=${month.prevParam}`}>
              <ChevronLeft />
            </Link>
          </Button>
          <div>
            <p className="text-xl font-semibold text-foreground capitalize">{month.label}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              Planeamento mensal
              {month.isCurrent && (
                <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                  Mês atual
                </Badge>
              )}
            </p>
          </div>
          <Button asChild variant="ghost" size="icon" aria-label="Mês seguinte">
            <Link href={`/planeamento?mes=${month.nextParam}`}>
              <ChevronRight />
            </Link>
          </Button>
          {!month.isCurrent && (
            <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs">
              <Link href="/planeamento">Voltar ao mês atual</Link>
            </Button>
          )}
        </div>
      </div>

      {data.categories.length ? (
        <PlaneamentoTabs
          initialTab={initialTab}
          planningProps={{
            month: data.month,
            previousMonth: data.previousMonth,
            categories: data.categories,
            existingBudgets: data.existingBudgets,
            referenceExpenseAverages: data.referenceExpenseAverages,
            expectedIncomeCents: data.expectedIncomeCents,
            previousExpectedIncomeCents: data.previousExpectedIncomeCents,
            committedExpenseTotals: data.committedExpenseTotals,
            isCurrentMonth: data.isCurrentMonth,
            timeline: data.timeline,
          }}
          trackingProps={{
            month: data.month,
            isCurrentMonth: data.isCurrentMonth,
            rows: data.tracking,
            recurring: data.recurring,
          }}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          Ainda não tem categorias de despesa configuradas para poder planear.
        </p>
      )}
    </div>
  );
}
