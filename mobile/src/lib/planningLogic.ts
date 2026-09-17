import { formatAmountCents } from "./format";

// Hand-duplicated from src/app/(app)/planeamento/PlanningPanel.tsx's
// module-local formulas (computeInsights/computeDivergences/
// computeMonthDeltas/foldCategoryTotals/distribute-amount weighting) — same
// rationale as api/types.ts: no shared workspace package on this branch, so
// keep this file's logic byte-for-byte in sync with the web source whenever
// either changes, rather than each platform inventing its own thresholds.

export type CategoryTotal = { label: string; value: number };

export function foldCategoryTotals(items: CategoryTotal[], topN = 8): CategoryTotal[] {
  const sorted = [...items].sort((a, b) => b.value - a.value);
  if (sorted.length <= topN) return sorted;
  const head = sorted.slice(0, topN);
  const tailSum = sorted.slice(topN).reduce((sum, row) => sum + row.value, 0);
  return [...head, { label: "Outras", value: tailSum }];
}

export type Insight = { text: string; tone: "positive" | "neutral" | "warning" };

export function computeInsights({
  order,
  categoryNamesById,
  getCents,
  referenceExpenseAverages,
  expectedIncomeCents,
  committedExpenseTotals,
  isCurrentMonth,
  totalPlannedCents,
  unplannedCount,
}: {
  order: string[];
  categoryNamesById: Map<string, string>;
  getCents: (id: string) => number;
  referenceExpenseAverages: Record<string, number>;
  expectedIncomeCents: number;
  committedExpenseTotals: Record<string, number>;
  isCurrentMonth: boolean;
  totalPlannedCents: number;
  unplannedCount: number;
}): Insight[] {
  const insights: Insight[] = [];

  if (isCurrentMonth) {
    let worstOverspend: { name: string; committedCents: number; plannedCents: number } | null = null;
    for (const id of order) {
      const planned = getCents(id);
      const committed = committedExpenseTotals[id] ?? 0;
      if (planned <= 0 || committed <= planned) continue;
      if (!worstOverspend || committed - planned > worstOverspend.committedCents - worstOverspend.plannedCents) {
        worstOverspend = { name: categoryNamesById.get(id) ?? "", committedCents: committed, plannedCents: planned };
      }
    }
    if (worstOverspend) {
      insights.push({
        text: `Já gastou mais do que planeou em ${worstOverspend.name} (${formatAmountCents(worstOverspend.committedCents)} de ${formatAmountCents(worstOverspend.plannedCents)}).`,
        tone: "warning",
      });
    }
  }

  let worstOverage: { name: string; deltaCents: number } | null = null;
  for (const id of order) {
    const planned = getCents(id);
    const average = referenceExpenseAverages[id] ?? 0;
    if (planned <= 0 || average <= 0) continue;
    const deltaCents = planned - average;
    if (deltaCents > average * 0.2 && deltaCents > 2000 && (!worstOverage || deltaCents > worstOverage.deltaCents)) {
      worstOverage = { name: categoryNamesById.get(id) ?? "", deltaCents };
    }
  }
  if (worstOverage) {
    insights.push({
      text: `${worstOverage.name} está ${formatAmountCents(worstOverage.deltaCents)} acima da média dos últimos 3 meses.`,
      tone: "warning",
    });
  }

  if (unplannedCount > 0) {
    insights.push({
      text: `${unplannedCount} categoria${unplannedCount === 1 ? "" : "s"} ainda ${
        unplannedCount === 1 ? "não tem" : "não têm"
      } orçamento definido.`,
      tone: "neutral",
    });
  }

  let largest: { name: string; cents: number } | null = null;
  for (const id of order) {
    const cents = getCents(id);
    if (cents > 0 && (!largest || cents > largest.cents)) largest = { name: categoryNamesById.get(id) ?? "", cents };
  }
  if (largest && expectedIncomeCents > 0) {
    const pct = Math.round((largest.cents / expectedIncomeCents) * 100);
    if (pct >= 10) {
      insights.push({ text: `${largest.name} representa ${pct}% da receita esperada.`, tone: "neutral" });
    }
  }

  if (expectedIncomeCents > 0) {
    const allocatedPct = Math.round((totalPlannedCents / expectedIncomeCents) * 100);
    insights.push({ text: `Com o plano atual, está a reservar ${allocatedPct}% da receita para despesas.`, tone: "neutral" });
  }

  return insights.slice(0, 3);
}

export type Divergence = { id: string; name: string; deltaCents: number; deltaPct: number };

export function computeDivergences({
  order,
  categoryNamesById,
  getCents,
  referenceExpenseAverages,
}: {
  order: string[];
  categoryNamesById: Map<string, string>;
  getCents: (id: string) => number;
  referenceExpenseAverages: Record<string, number>;
}): Divergence[] {
  const items: Divergence[] = [];
  for (const id of order) {
    const planned = getCents(id);
    const average = referenceExpenseAverages[id] ?? 0;
    if (planned <= 0 || average <= 0) continue;
    const deltaCents = planned - average;
    if (Math.abs(deltaCents) < 2000 || Math.abs(deltaCents) < average * 0.2) continue;
    items.push({ id, name: categoryNamesById.get(id) ?? "", deltaCents, deltaPct: Math.round((deltaCents / average) * 100) });
  }
  items.sort((a, b) => Math.abs(b.deltaCents) - Math.abs(a.deltaCents));
  return items.slice(0, 4);
}

export type MonthDelta = { id: string; name: string; deltaCents: number };

export function computeMonthDeltas({
  order,
  categoryNamesById,
  getCents,
  previousByCategory,
}: {
  order: string[];
  categoryNamesById: Map<string, string>;
  getCents: (id: string) => number;
  previousByCategory: Map<string, number>;
}): MonthDelta[] {
  const items: MonthDelta[] = [];
  for (const id of order) {
    const deltaCents = getCents(id) - (previousByCategory.get(id) ?? 0);
    if (deltaCents === 0) continue;
    items.push({ id, name: categoryNamesById.get(id) ?? "", deltaCents });
  }
  items.sort((a, b) => Math.abs(b.deltaCents) - Math.abs(a.deltaCents));
  return items.slice(0, 3);
}

// Weighted split of `amountToDistribute` across `unplannedIds`, weighted by
// each category's reference average (even split if none have one) — same
// algorithm backing both "Distribuir automaticamente" and "Deixar €X por
// atribuir" (the caller just passes a different amount).
export function distributeWeighted(
  unplannedIds: string[],
  referenceExpenseAverages: Record<string, number>,
  amountToDistribute: number,
): Record<string, number> {
  if (unplannedIds.length === 0 || amountToDistribute <= 0) return {};
  const weights = unplannedIds.map((id) => referenceExpenseAverages[id] ?? 0);
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  const result: Record<string, number> = {};
  unplannedIds.forEach((id, i) => {
    const share = totalWeight > 0 ? weights[i] / totalWeight : 1 / unplannedIds.length;
    result[id] = Math.round(amountToDistribute * share);
  });
  return result;
}
