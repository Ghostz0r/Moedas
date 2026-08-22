"use client";

import { useMemo, useState } from "react";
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
import { GripVertical, Sparkles, Wand2 } from "lucide-react";
import { saveBudgetPlan } from "@/lib/actions/budgets";
import { reorderCategories } from "@/lib/actions/categories";
import { useServerAction } from "@/lib/useServerAction";
import { formatAmountCents, parseAmountToCents } from "@/lib/format";
import { shiftMonthParam } from "@/lib/month";
import { CategoryIcon } from "@/lib/categoryIcons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";

type Category = { id: string; name: string };
type ExistingBudget = { categoryId: string; month: string; amountCents: number };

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

export function PlanningPanel({
  month,
  categories,
  existingBudgets,
  referenceExpenseAverages,
  referenceIncomeAverage,
}: {
  month: string;
  categories: Category[];
  existingBudgets: ExistingBudget[];
  referenceExpenseAverages: Record<string, number>;
  referenceIncomeAverage: number;
}) {
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [order, setOrder] = useState<string[]>(categories.map((c) => c.id));
  const [copyMonths, setCopyMonths] = useState("3");
  const [increasePercent, setIncreasePercent] = useState("10");

  const categoriesById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const existingByCategory = useMemo(
    () => new Map(existingBudgets.filter((b) => b.month === month).map((b) => [b.categoryId, b.amountCents])),
    [existingBudgets, month],
  );

  const { run: runSave, isPending: isSaving, error: saveError } = useServerAction(saveBudgetPlan, {
    onSuccess: () => {
      setEdits({});
      router.refresh();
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
  const unallocatedCents = referenceIncomeAverage - totalPlannedCents;
  const savingsRate = referenceIncomeAverage > 0 ? Math.round((unallocatedCents / referenceIncomeAverage) * 100) : null;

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

  function handleIncreaseAll() {
    const pct = Number.parseFloat(increasePercent.replace(",", "."));
    if (Number.isNaN(pct)) return;
    setEdits((prev) => {
      const next = { ...prev };
      for (const id of order) {
        const base = getCents(id) || referenceExpenseAverages[id] || 0;
        if (base > 0) next[id] = toAmountString(Math.round(base * (1 + pct / 100)));
      }
      return next;
    });
  }

  function handleAutoDistribute() {
    const unplanned = order.filter((id) => getCents(id) === 0);
    if (unplanned.length === 0 || unallocatedCents <= 0) return;

    const weights = unplanned.map((id) => referenceExpenseAverages[id] ?? 0);
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);

    setEdits((prev) => {
      const next = { ...prev };
      unplanned.forEach((id, i) => {
        const share = totalWeight > 0 ? weights[i] / totalWeight : 1 / unplanned.length;
        next[id] = toAmountString(Math.round(unallocatedCents * share));
      });
      return next;
    });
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

  function handleCopyForward() {
    const n = Math.max(1, Math.min(24, Number.parseInt(copyMonths, 10) || 0));
    const monthsAhead: string[] = [];
    let cursor = month.slice(0, 7);
    for (let i = 0; i < n; i++) {
      cursor = shiftMonthParam(cursor, 1);
      monthsAhead.push(`${cursor}-01`);
    }

    const currentEntries = order
      .filter((id) => getCents(id) > 0)
      .map((id) => ({ categoryId: id, amount: getValue(id) }));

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
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryTile label="Receita esperada" value={formatAmountCents(referenceIncomeAverage)} />
        <SummaryTile label="Total planeado" value={formatAmountCents(totalPlannedCents)} />
        <SummaryTile
          label="Por atribuir"
          value={formatAmountCents(unallocatedCents)}
          tone={unallocatedCents < 0 ? "destructive" : "default"}
        />
        <SummaryTile
          label="Taxa de poupança implícita"
          value={savingsRate !== null ? `${savingsRate}%` : "—"}
          tone={savingsRate !== null && savingsRate < 0 ? "destructive" : "default"}
        />
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border/70 bg-muted/40 p-3">
        <Button type="button" variant="outline" size="sm" onClick={handleAutoDistribute}>
          <Wand2 className="size-3.5" /> Distribuir automaticamente
        </Button>
        <div className="flex items-end gap-1.5">
          <div className="flex flex-col gap-1">
            <Label htmlFor="increasePercent" className="text-xs text-muted-foreground">
              Aumentar tudo (%)
            </Label>
            <Input
              id="increasePercent"
              value={increasePercent}
              onChange={(e) => setIncreasePercent(e.target.value)}
              className="h-8 w-16"
              inputMode="decimal"
            />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={handleIncreaseAll}>
            Aplicar
          </Button>
        </div>
        <div className="flex items-end gap-1.5">
          <div className="flex flex-col gap-1">
            <Label htmlFor="copyMonths" className="text-xs text-muted-foreground">
              Copiar para os próximos (meses)
            </Label>
            <Input
              id="copyMonths"
              value={copyMonths}
              onChange={(e) => setCopyMonths(e.target.value)}
              className="h-8 w-16"
              inputMode="numeric"
            />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={handleCopyForward} disabled={isSaving}>
            <Sparkles className="size-3.5" /> Copiar e guardar
          </Button>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={handleReset} className="ml-auto text-muted-foreground">
          Repor
        </Button>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={order} strategy={rectSortingStrategy}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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

      <div className="flex items-center gap-3">
        <Button type="button" onClick={handleSave} disabled={isSaving}>
          {isSaving ? "A guardar..." : "Guardar"}
        </Button>
        {saveError && <p className="text-sm text-destructive">{saveError}</p>}
      </div>
    </div>
  );
}

function SummaryTile({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "destructive";
}) {
  return (
    <div className="rounded-lg border border-border/70 bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-lg font-semibold ${tone === "destructive" ? "text-destructive" : "text-foreground"}`}>
        {value}
      </p>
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
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      // Card (src/components/ui/card.tsx) isn't wrapped in forwardRef, so a
      // ref passed to it is silently dropped — dnd-kit needs a real DOM
      // node to measure/position, so this replicates Card's own classes on
      // a plain div instead of nesting <Card> inside (which would just
      // move the same ref problem down one level).
      className="flex min-w-0 flex-col gap-2.5 rounded-lg border border-border/70 bg-card p-4 text-sm text-card-foreground shadow-[var(--elev-sm)] dark:border-border"
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab text-muted-foreground/60 hover:text-muted-foreground active:cursor-grabbing"
          aria-label={`Reordenar ${name}`}
        >
          <GripVertical className="size-4" />
        </button>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
          <CategoryIcon name={name} className="size-3.5" />
        </span>
        <span className="truncate text-sm font-medium text-foreground">{name}</span>
      </div>

      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="0,00" inputMode="decimal" />

      <p className="text-xs text-muted-foreground">
        Média: {referenceAverage > 0 ? formatAmountCents(referenceAverage) : "—"}
      </p>

      <div className="flex flex-wrap gap-1.5">
        <Badge variant="secondary" asChild>
          <button type="button" onClick={onQuickIncrease}>
            +10%
          </button>
        </Badge>
        <Badge variant="secondary" asChild>
          <button type="button" onClick={onQuickAverage}>
            Média
          </button>
        </Badge>
        <Badge variant="outline" asChild>
          <button type="button" onClick={onQuickClear}>
            Limpar
          </button>
        </Badge>
      </div>
    </div>
  );
}
