"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, useSortable, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Lightbulb, TrendingDown, TrendingUp } from "lucide-react";
import { saveBudgetPlan } from "@/lib/actions/budgets";
import { reorderCategories } from "@/lib/actions/categories";
import { useServerAction } from "@/lib/useServerAction";
import { formatAmountCents, parseAmountToCents } from "@/lib/format";
import { shiftMonthParam } from "@/lib/month";
import { foldCategoryTotals } from "@/lib/analytics";
import { CategoryIcon } from "@/lib/categoryIcons";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ToolsMenu } from "./ToolsMenu";
import { DistributionBar } from "../dashboard/charts";

type Category = { id: string; name: string };
type ExistingBudget = { categoryId: string; month: string; amountCents: number };
type TimelineMonth = { param: string; shortLabel: string; isCurrent: boolean; totalCents: number | null };
type Insight = { text: string; tone: "positive" | "neutral" | "warning" };

function toAmountString(cents: number): string {
  return cents > 0 ? (cents / 100).toFixed(2).replace(".", ",") : "";
}

function toCents(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === "") return 0;
  try {
    const cents = parseAmountToCents(trimmed);
    return cents > 0 ? cents : 0;
  } catch {
    return 0;
  }
}

export type PlanningPanelProps = {
  month: string;
  previousMonth: string;
  categories: Category[];
  existingBudgets: ExistingBudget[];
  referenceExpenseAverages: Record<string, number>;
  expectedIncomeCents: number;
  previousExpectedIncomeCents: number;
  committedExpenseTotals: Record<string, number>;
  isCurrentMonth: boolean;
  timeline: TimelineMonth[];
};

export function PlanningPanel({
  month,
  previousMonth,
  categories,
  existingBudgets,
  referenceExpenseAverages,
  expectedIncomeCents,
  previousExpectedIncomeCents,
  committedExpenseTotals,
  isCurrentMonth,
  timeline,
}: PlanningPanelProps) {
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [order, setOrder] = useState<string[]>(categories.map((c) => c.id));
  const [copyMonths, setCopyMonths] = useState("3");
  const [justSaved, setJustSaved] = useState(false);

  const categoriesById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const existingByCategory = useMemo(
    () => new Map(existingBudgets.filter((b) => b.month === month).map((b) => [b.categoryId, b.amountCents])),
    [existingBudgets, month],
  );
  const previousByCategory = useMemo(
    () => new Map(existingBudgets.filter((b) => b.month === previousMonth).map((b) => [b.categoryId, b.amountCents])),
    [existingBudgets, previousMonth],
  );

  const { run: runSave, isPending: isSaving, error: saveError } = useServerAction(saveBudgetPlan, {
    onSuccess: () => {
      setEdits({});
      setJustSaved(true);
      router.refresh();
      setTimeout(() => setJustSaved(false), 3000);
    },
  });
  const { run: runReorder, error: reorderError } = useServerAction(reorderCategories, {
    onSuccess: () => router.refresh(),
  });

  function getValue(categoryId: string): string {
    if (categoryId in edits) return edits[categoryId];
    return toAmountString(existingByCategory.get(categoryId) ?? 0);
  }

  function getCents(categoryId: string): number {
    return toCents(getValue(categoryId));
  }

  function setCents(categoryId: string, cents: number) {
    setEdits((prev) => ({ ...prev, [categoryId]: toAmountString(cents) }));
  }

  const totalPlannedCents = order.reduce((sum, id) => sum + getCents(id), 0);
  const unallocatedCents = expectedIncomeCents - totalPlannedCents;
  const savingsRate = expectedIncomeCents > 0 ? Math.round((unallocatedCents / expectedIncomeCents) * 100) : null;
  const allocationPercent = expectedIncomeCents > 0 ? (totalPlannedCents / expectedIncomeCents) * 100 : 0;
  const unplannedIds = order.filter((id) => getCents(id) === 0);
  const isDirty = Object.keys(edits).length > 0;
  const editCount = Object.keys(edits).length;

  const totalCommittedCents = order.reduce((sum, id) => sum + (committedExpenseTotals[id] ?? 0), 0);

  const previousTotalPlannedCents = order.reduce((sum, id) => sum + (previousByCategory.get(id) ?? 0), 0);

  const insights = useMemo(
    () =>
      computeInsights({
        order,
        categoriesById,
        getCents,
        referenceExpenseAverages,
        expectedIncomeCents,
        committedExpenseTotals,
        isCurrentMonth,
        totalPlannedCents,
        unplannedCount: unplannedIds.length,
      }),
    // getCents reads from edits/existingByCategory via closures already
    // captured above — those are the real dependencies, not the function
    // identity itself, which changes every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      order,
      categoriesById,
      edits,
      existingByCategory,
      referenceExpenseAverages,
      expectedIncomeCents,
      committedExpenseTotals,
      isCurrentMonth,
      totalPlannedCents,
      unplannedIds.length,
    ],
  );

  const divergences = useMemo(
    () => computeDivergences({ order, categoriesById, getCents, referenceExpenseAverages }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [order, categoriesById, edits, existingByCategory, referenceExpenseAverages],
  );

  const previousSavingsRate =
    previousExpectedIncomeCents > 0
      ? Math.round(((previousExpectedIncomeCents - previousTotalPlannedCents) / previousExpectedIncomeCents) * 100)
      : null;
  const savingsRateDelta = savingsRate !== null && previousSavingsRate !== null ? savingsRate - previousSavingsRate : null;
  const monthDeltas = useMemo(
    () => computeMonthDeltas({ order, categoriesById, getCents, previousByCategory }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [order, categoriesById, edits, existingByCategory, previousByCategory],
  );

  const distribution = useMemo(
    () =>
      foldCategoryTotals(
        order
          .map((id) => ({ label: categoriesById.get(id)?.name ?? "—", value: getCents(id) }))
          .filter((d) => d.value > 0),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [order, categoriesById, edits, existingByCategory],
  );

  function handleQuickAverage(categoryId: string) {
    setCents(categoryId, referenceExpenseAverages[categoryId] ?? 0);
  }

  function handleQuickIncrease(categoryId: string) {
    const base = getCents(categoryId) || referenceExpenseAverages[categoryId] || 0;
    setCents(categoryId, Math.round(base * 1.1));
  }

  function handleQuickClear(categoryId: string) {
    setCents(categoryId, 0);
  }

  function handleAdjustAll(percent: number) {
    setEdits((prev) => {
      const next = { ...prev };
      for (const id of order) {
        const base = getCents(id) || referenceExpenseAverages[id] || 0;
        if (base > 0) next[id] = toAmountString(Math.max(0, Math.round(base * (1 + percent / 100))));
      }
      return next;
    });
  }

  function distributeAmount(amountToDistribute: number) {
    if (unplannedIds.length === 0 || amountToDistribute <= 0) return;

    const weights = unplannedIds.map((id) => referenceExpenseAverages[id] ?? 0);
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);

    setEdits((prev) => {
      const next = { ...prev };
      unplannedIds.forEach((id, i) => {
        const share = totalWeight > 0 ? weights[i] / totalWeight : 1 / unplannedIds.length;
        next[id] = toAmountString(Math.round(amountToDistribute * share));
      });
      return next;
    });
  }

  function handleAutoDistribute() {
    distributeAmount(unallocatedCents);
  }

  // Guarded by construction: if desiredRemainingCents >= unallocatedCents,
  // the amount clamps to 0 and distributeAmount() no-ops rather than
  // distributing nothing to every category.
  function handleDistributeLeaving(desiredRemainingCents: number) {
    distributeAmount(Math.max(0, unallocatedCents - desiredRemainingCents));
  }

  function handleApplyAverages() {
    setEdits((prev) => {
      const next = { ...prev };
      for (const id of order) {
        next[id] = toAmountString(referenceExpenseAverages[id] ?? 0);
      }
      return next;
    });
  }

  function handleRoundValues() {
    setEdits((prev) => {
      const next = { ...prev };
      for (const id of order) {
        const cents = getCents(id);
        if (cents <= 0) continue;
        next[id] = toAmountString(Math.round(cents / 500) * 500);
      }
      return next;
    });
  }

  function handleCopyPreviousMonth() {
    if (previousByCategory.size === 0) return;
    setEdits((prev) => {
      const next = { ...prev };
      for (const [categoryId, cents] of previousByCategory) {
        next[categoryId] = toAmountString(cents);
      }
      return next;
    });
  }

  function handleClearPlanning() {
    setEdits((prev) => {
      const next = { ...prev };
      for (const id of order) next[id] = "";
      return next;
    });
  }

  function handleResetOrder() {
    const alphabetical = [...order].sort((a, b) =>
      (categoriesById.get(a)?.name ?? "").localeCompare(categoriesById.get(b)?.name ?? "", "pt"),
    );
    setOrder(alphabetical);
    runReorder(alphabetical);
  }

  function handleReset() {
    setEdits({});
  }

  function handleSave() {
    const entries = order
      .filter((id) => id in edits || existingByCategory.has(id))
      .map((id) => ({ categoryId: id, month, amount: getValue(id) }));
    if (entries.length === 0) return;
    runSave(entries);
  }

  function handleCopyForwardAndSave() {
    const n = Math.max(1, Math.min(24, Number.parseInt(copyMonths, 10) || 0));
    const monthsAhead: string[] = [];
    let cursor = month.slice(0, 7);
    for (let i = 0; i < n; i++) {
      cursor = shiftMonthParam(cursor, 1);
      monthsAhead.push(`${cursor}-01`);
    }

    const currentEntries = order.filter((id) => getCents(id) > 0).map((id) => ({ categoryId: id, amount: getValue(id) }));

    const entries = [
      ...currentEntries.map((e) => ({ ...e, month })),
      ...monthsAhead.flatMap((m) => currentEntries.map((e) => ({ ...e, month: m }))),
    ];
    if (entries.length === 0) return;
    runSave(entries);
  }

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = order.indexOf(String(active.id));
    const newIndex = order.indexOf(String(over.id));
    const nextOrder = arrayMove(order, oldIndex, newIndex);
    setOrder(nextOrder);
    runReorder(nextOrder);
  }

  return (
    <div className="flex flex-col gap-7">
      {/* Allocation overview — the hero of the page. One number dominates:
          how much is still unassigned. Everything else here is context for
          that number, not a competing headline. */}
      <section className="rounded-2xl border border-border/60 bg-card p-6 sm:p-7">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Por atribuir</p>
          <p
            className={cn(
              "mt-1.5 text-4xl font-semibold tabular-nums transition-colors",
              unallocatedCents < 0 ? "text-destructive" : "text-foreground",
            )}
          >
            {formatAmountCents(unallocatedCents)}
          </p>
          {savingsRate !== null && (
            <p className={cn("mt-1 text-sm", savingsRate < 0 ? "font-medium text-destructive" : "text-muted-foreground")}>
              {savingsRate < 0
                ? `${Math.abs(savingsRate)}% acima da receita esperada`
                : `${savingsRate}% da receita ainda por atribuir`}
            </p>
          )}
        </div>

        <div className="mt-6">
          <div className="mb-1.5 flex items-baseline justify-between text-xs text-muted-foreground">
            <span>{formatAmountCents(totalPlannedCents)} planeado</span>
            <span>Receita esperada {formatAmountCents(expectedIncomeCents)}</span>
          </div>
          <Progress
            value={Math.min(100, Math.max(0, allocationPercent))}
            className="h-2"
            indicatorClassName={unallocatedCents < 0 ? "bg-destructive" : undefined}
          />
          {unallocatedCents < 0 && (
            <p className="mt-1.5 text-xs font-medium text-destructive">
              Plano acima da receita esperada em {formatAmountCents(Math.abs(unallocatedCents))}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-border/50 pt-3 text-xs text-muted-foreground">
          <span>Comprometido {formatAmountCents(totalCommittedCents)}</span>
          {totalPlannedCents > 0 && <span>{Math.round((totalCommittedCents / totalPlannedCents) * 100)}% do planeado</span>}
        </div>

        {distribution.length > 0 && (
          <div className="mt-5 border-t border-border/50 pt-4">
            <p className="mb-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">Para onde vai o planeado</p>
            <DistributionBar data={distribution} />
          </div>
        )}
      </section>

      {insights.length > 0 && (
        <div className="rounded-lg bg-muted/50 px-4 py-3">
          <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            <Lightbulb className="size-3.5" /> Planeamento
          </p>
          <ul className="mt-1.5 flex flex-col gap-1">
            {insights.map((item, i) => (
              <li
                key={i}
                className={cn(
                  "text-sm",
                  item.tone === "warning" && "font-medium text-warning",
                  item.tone === "positive" && "text-success",
                  item.tone === "neutral" && "text-foreground",
                )}
              >
                {item.text}
              </li>
            ))}
          </ul>
        </div>
      )}

      <ToolsMenu
        unallocatedCents={unallocatedCents}
        unplannedCount={unplannedIds.length}
        onDistribute={handleAutoDistribute}
        onAdjustAll={handleAdjustAll}
        onApplyAverages={handleApplyAverages}
        onRoundValues={handleRoundValues}
        onDistributeLeaving={handleDistributeLeaving}
        onCopyPreviousMonth={handleCopyPreviousMonth}
        hasPreviousMonthData={previousByCategory.size > 0}
        copyForwardCount={copyMonths}
        onCopyForwardCountChange={setCopyMonths}
        onCopyForwardAndSave={handleCopyForwardAndSave}
        isSaving={isSaving}
        onClearPlanning={handleClearPlanning}
        onResetOrder={handleResetOrder}
      />

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={order} strategy={rectSortingStrategy}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {order.map((id) => {
              const category = categoriesById.get(id);
              if (!category) return null;
              return (
                <CategoryCard
                  key={id}
                  id={id}
                  name={category.name}
                  value={getValue(id)}
                  referenceAverage={referenceExpenseAverages[id] ?? 0}
                  onChange={(value) => setEdits((prev) => ({ ...prev, [id]: value }))}
                  onQuickAverage={() => handleQuickAverage(id)}
                  onQuickIncrease={() => handleQuickIncrease(id)}
                  onQuickClear={() => handleQuickClear(id)}
                />
              );
            })}
          </div>
        </SortableContext>
      </DndContext>
      {reorderError && <p className="text-sm text-destructive">{reorderError}</p>}

      {(divergences.length > 0 || previousByCategory.size > 0) && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {divergences.length > 0 && <DivergenceSection items={divergences} />}
          {previousByCategory.size > 0 && (
            <PreviousMonthSection
              totalDeltaCents={totalPlannedCents - previousTotalPlannedCents}
              savingsRateDelta={savingsRateDelta}
              topDeltas={monthDeltas}
            />
          )}
        </div>
      )}

      {timeline.length > 0 && <TimelineStrip months={timeline} currentParam={month.slice(0, 7)} />}

      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 transition-colors duration-200",
          isDirty ? "border-primary/25 bg-primary/5" : "border-border/50 bg-muted/25",
        )}
      >
        <p className="text-sm text-muted-foreground">
          {isDirty
            ? `${editCount} alteraç${editCount === 1 ? "ão" : "ões"} por guardar`
            : justSaved
              ? "Planeamento guardado"
              : "Sem alterações por guardar"}
        </p>
        <div className="flex items-center gap-2">
          {isDirty && (
            <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
              Repor
            </Button>
          )}
          <Button type="button" size="sm" variant={isDirty ? "default" : "secondary"} onClick={handleSave} disabled={!isDirty || isSaving}>
            {isSaving ? "A guardar..." : "Guardar planeamento"}
          </Button>
        </div>
        {saveError && <p className="w-full text-sm text-destructive">{saveError}</p>}
      </div>
    </div>
  );
}

function computeInsights({
  order,
  categoriesById,
  getCents,
  referenceExpenseAverages,
  expectedIncomeCents,
  committedExpenseTotals,
  isCurrentMonth,
  totalPlannedCents,
  unplannedCount,
}: {
  order: string[];
  categoriesById: Map<string, Category>;
  getCents: (id: string) => number;
  referenceExpenseAverages: Record<string, number>;
  expectedIncomeCents: number;
  committedExpenseTotals: Record<string, number>;
  isCurrentMonth: boolean;
  totalPlannedCents: number;
  unplannedCount: number;
}): Insight[] {
  const insights: Insight[] = [];

  // Priority 1: already overspent a planned category this month — the
  // single most urgent, actionable thing to look at right now.
  if (isCurrentMonth) {
    let worstOverspend: { name: string; committedCents: number; plannedCents: number } | null = null;
    for (const id of order) {
      const planned = getCents(id);
      const committed = committedExpenseTotals[id] ?? 0;
      if (planned <= 0 || committed <= planned) continue;
      if (!worstOverspend || committed - planned > worstOverspend.committedCents - worstOverspend.plannedCents) {
        worstOverspend = { name: categoriesById.get(id)?.name ?? "", committedCents: committed, plannedCents: planned };
      }
    }
    if (worstOverspend) {
      insights.push({
        text: `Já gastou mais do que planeou em ${worstOverspend.name} (${formatAmountCents(worstOverspend.committedCents)} de ${formatAmountCents(worstOverspend.plannedCents)}).`,
        tone: "warning",
      });
    }
  }

  // Priority 2: the category planned furthest above its own history, if
  // it's a meaningful gap (not just noise).
  let worstOverage: { name: string; deltaCents: number } | null = null;
  for (const id of order) {
    const planned = getCents(id);
    const average = referenceExpenseAverages[id] ?? 0;
    if (planned <= 0 || average <= 0) continue;
    const deltaCents = planned - average;
    if (deltaCents > average * 0.2 && deltaCents > 2000 && (!worstOverage || deltaCents > worstOverage.deltaCents)) {
      worstOverage = { name: categoriesById.get(id)?.name ?? "", deltaCents };
    }
  }
  if (worstOverage) {
    insights.push({
      text: `${worstOverage.name} está ${formatAmountCents(worstOverage.deltaCents)} acima da média dos últimos 3 meses.`,
      tone: "warning",
    });
  }

  // Priority 3: categories still waiting on a decision.
  if (unplannedCount > 0) {
    insights.push({
      text: `${unplannedCount} categoria${unplannedCount === 1 ? "" : "s"} ainda ${
        unplannedCount === 1 ? "não tem" : "não têm"
      } orçamento definido.`,
      tone: "neutral",
    });
  }

  // Priority 4: how concentrated the plan is in its single largest category.
  let largest: { name: string; cents: number } | null = null;
  for (const id of order) {
    const cents = getCents(id);
    if (cents > 0 && (!largest || cents > largest.cents)) largest = { name: categoriesById.get(id)?.name ?? "", cents };
  }
  if (largest && expectedIncomeCents > 0) {
    const pct = Math.round((largest.cents / expectedIncomeCents) * 100);
    if (pct >= 10) {
      insights.push({ text: `${largest.name} representa ${pct}% da receita esperada.`, tone: "neutral" });
    }
  }

  // Priority 5 (fallback): the overall picture, always available once
  // income is known.
  if (expectedIncomeCents > 0) {
    const allocatedPct = Math.round((totalPlannedCents / expectedIncomeCents) * 100);
    insights.push({ text: `Com o plano atual, está a reservar ${allocatedPct}% da receita para despesas.`, tone: "neutral" });
  }

  return insights.slice(0, 3);
}

// Same noise floor as the worst-overage insight above (20%/€20) but
// stricter than the category card's own 5%-only badge threshold — this
// list should only ever surface a handful of real signals, not restate
// every card's badge.
function computeDivergences({
  order,
  categoriesById,
  getCents,
  referenceExpenseAverages,
}: {
  order: string[];
  categoriesById: Map<string, Category>;
  getCents: (id: string) => number;
  referenceExpenseAverages: Record<string, number>;
}): { id: string; name: string; deltaCents: number; deltaPct: number }[] {
  const items: { id: string; name: string; deltaCents: number; deltaPct: number }[] = [];
  for (const id of order) {
    const planned = getCents(id);
    const average = referenceExpenseAverages[id] ?? 0;
    if (planned <= 0 || average <= 0) continue;
    const deltaCents = planned - average;
    if (Math.abs(deltaCents) < 2000 || Math.abs(deltaCents) < average * 0.2) continue;
    items.push({ id, name: categoriesById.get(id)?.name ?? "", deltaCents, deltaPct: Math.round((deltaCents / average) * 100) });
  }
  items.sort((a, b) => Math.abs(b.deltaCents) - Math.abs(a.deltaCents));
  return items.slice(0, 4);
}

function computeMonthDeltas({
  order,
  categoriesById,
  getCents,
  previousByCategory,
}: {
  order: string[];
  categoriesById: Map<string, Category>;
  getCents: (id: string) => number;
  previousByCategory: Map<string, number>;
}): { id: string; name: string; deltaCents: number }[] {
  const items: { id: string; name: string; deltaCents: number }[] = [];
  for (const id of order) {
    const deltaCents = getCents(id) - (previousByCategory.get(id) ?? 0);
    if (deltaCents === 0) continue;
    items.push({ id, name: categoriesById.get(id)?.name ?? "", deltaCents });
  }
  items.sort((a, b) => Math.abs(b.deltaCents) - Math.abs(a.deltaCents));
  return items.slice(0, 3);
}

function DivergenceSection({ items }: { items: { id: string; name: string; deltaCents: number; deltaPct: number }[] }) {
  return (
    <div className="rounded-xl border border-border/50 bg-card p-4">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Onde estou a divergir?</p>
      <ul className="mt-2.5 flex flex-col gap-1.5">
        {items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-foreground">{item.name}</span>
            <span className={cn("flex shrink-0 items-center gap-1 font-medium tabular-nums", item.deltaCents > 0 ? "text-warning" : "text-success")}>
              {item.deltaCents > 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
              {item.deltaCents > 0 ? "+" : ""}
              {formatAmountCents(item.deltaCents)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PreviousMonthSection({
  totalDeltaCents,
  savingsRateDelta,
  topDeltas,
}: {
  totalDeltaCents: number;
  savingsRateDelta: number | null;
  topDeltas: { id: string; name: string; deltaCents: number }[];
}) {
  return (
    <div className="rounded-xl border border-border/50 bg-card p-4">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Vs. mês anterior</p>
      <div className="mt-2.5 flex items-center justify-between text-sm">
        <span className="text-muted-foreground">Total planeado</span>
        <span className={cn("font-medium tabular-nums", totalDeltaCents > 0 ? "text-warning" : totalDeltaCents < 0 ? "text-success" : "text-foreground")}>
          {totalDeltaCents > 0 ? "+" : ""}
          {formatAmountCents(totalDeltaCents)}
        </span>
      </div>
      {savingsRateDelta !== null && (
        <div className="mt-1 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Taxa de poupança</span>
          <span className={cn("font-medium tabular-nums", savingsRateDelta < 0 ? "text-warning" : savingsRateDelta > 0 ? "text-success" : "text-foreground")}>
            {savingsRateDelta > 0 ? "+" : ""}
            {savingsRateDelta} p.p.
          </span>
        </div>
      )}
      {topDeltas.length > 0 && (
        <ul className="mt-2.5 flex flex-col gap-1 border-t border-border/50 pt-2.5">
          {topDeltas.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span className="min-w-0 truncate">{item.name}</span>
              <span className="shrink-0 tabular-nums">
                {item.deltaCents > 0 ? "+" : ""}
                {formatAmountCents(item.deltaCents)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TimelineStrip({ months, currentParam }: { months: TimelineMonth[]; currentParam: string }) {
  return (
    <div className="flex items-stretch gap-2 overflow-x-auto">
      {months.map((m) => {
        const isViewed = m.param === currentParam;
        return (
          <Link
            key={m.param}
            href={`/planeamento?mes=${m.param}`}
            className={cn(
              "flex min-w-24 flex-1 flex-col items-center gap-0.5 rounded-lg border px-3 py-2 text-center transition-colors",
              isViewed ? "border-primary/30 bg-primary/5" : "border-border/50 bg-card hover:bg-muted/50",
            )}
          >
            <span className={cn("text-[11px] capitalize", isViewed ? "font-medium text-primary" : "text-muted-foreground")}>
              {m.shortLabel}
              {m.isCurrent && !isViewed ? " ·" : ""}
            </span>
            <span className="text-sm font-medium tabular-nums text-foreground">
              {m.totalCents !== null ? formatAmountCents(m.totalCents) : "—"}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

function CategoryCard({
  id,
  name,
  value,
  referenceAverage,
  onChange,
  onQuickAverage,
  onQuickIncrease,
  onQuickClear,
}: {
  id: string;
  name: string;
  value: string;
  referenceAverage: number;
  onChange: (value: string) => void;
  onQuickAverage: () => void;
  onQuickIncrease: () => void;
  onQuickClear: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const plannedCents = toCents(value);
  const status = computeCardStatus(plannedCents, referenceAverage);

  return (
    <div
      ref={setNodeRef}
      style={style}
      // Card (src/components/ui/card.tsx) isn't wrapped in forwardRef, so a
      // ref passed to it is silently dropped — dnd-kit needs a real DOM
      // node to measure/position, so this replicates Card's own classes on
      // a plain div instead of nesting <Card> inside (which would just
      // move the same ref problem down one level).
      className={cn(
        "group flex min-w-0 flex-col gap-3 rounded-xl border border-border/60 bg-card p-4 text-sm text-card-foreground shadow-[var(--elev-sm)] transition-shadow dark:border-border",
        isDragging ? "shadow-[var(--elev-md)] opacity-90" : "hover:shadow-[var(--elev-md)]",
      )}
    >
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
          <CategoryIcon name={name} className="size-4" />
        </span>
        <span className="min-w-0 flex-1 truncate text-base font-medium text-foreground">{name}</span>
        {/* Faintly visible at rest (touch devices have no hover state to
            reveal it otherwise), clearly obvious on hover/focus. */}
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="shrink-0 cursor-grab touch-none text-muted-foreground/30 transition-colors hover:text-muted-foreground! focus-visible:text-muted-foreground! active:cursor-grabbing"
          aria-label={`Reordenar ${name}`}
        >
          <GripVertical className="size-4" />
        </button>
      </div>

      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="0,00"
        inputMode="decimal"
        className="h-10 text-lg font-semibold tabular-nums"
      />

      <p className="text-xs text-muted-foreground">
        Média {referenceAverage > 0 ? formatAmountCents(referenceAverage) : "—"}
        {status && (
          <>
            {" · "}
            <span
              className={cn(
                "font-medium",
                status.tone === "warn" && "text-warning",
                status.tone === "positive" && "text-success",
              )}
            >
              {status.label}
            </span>
          </>
        )}
      </p>

      <div className="-mx-1 flex items-center gap-1 text-xs">
        <button
          type="button"
          onClick={onQuickIncrease}
          className="rounded px-1.5 py-1 font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          +10%
        </button>
        <button
          type="button"
          onClick={onQuickAverage}
          className="rounded px-1.5 py-1 font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          Média
        </button>
        <button
          type="button"
          onClick={onQuickClear}
          className="rounded px-1.5 py-1 font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          Limpar
        </button>
      </div>
    </div>
  );
}

function computeCardStatus(plannedCents: number, averageCents: number): { label: string; tone: "warn" | "positive" } | null {
  if (plannedCents === 0) {
    return averageCents > 0 ? { label: "Não planeado", tone: "warn" } : null;
  }
  if (averageCents <= 0) return null;

  const deltaPct = Math.round(((plannedCents - averageCents) / averageCents) * 100);
  if (Math.abs(deltaPct) < 5) return null;

  return {
    label: `${deltaPct > 0 ? "+" : ""}${deltaPct}% vs média`,
    tone: deltaPct > 0 ? "warn" : "positive",
  };
}
