import { useMemo, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import DraggableFlatList, { type RenderItemParams } from "react-native-draggable-flatlist";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { PieChart } from "react-native-gifted-charts";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents, toAmountString, toCentsOrZero } from "../lib/format";
import { shiftMonthParam } from "../lib/month";
import {
  computeDivergences,
  computeInsights,
  computeMonthDeltas,
  distributeWeighted,
  foldCategoryTotals,
  type Insight,
} from "../lib/planningLogic";
import type { PlanningData } from "../api/types";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, radius, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { IconBadge } from "../components/ui/IconBadge";

function cardStatus(plannedCents: number, averageCents: number): { label: string; tone: "warn" | "positive" } | null {
  if (plannedCents === 0) return averageCents > 0 ? { label: "Não planeado", tone: "warn" } : null;
  if (averageCents <= 0) return null;
  const deltaPct = Math.round(((plannedCents - averageCents) / averageCents) * 100);
  if (Math.abs(deltaPct) < 5) return null;
  return { label: `${deltaPct > 0 ? "+" : ""}${deltaPct}% vs média`, tone: deltaPct > 0 ? "warn" : "positive" };
}

export function PlanearTab({
  data,
  monthParam,
  onReload,
}: {
  data: PlanningData;
  monthParam: string;
  onReload: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();

  const [edits, setEdits] = useState<Record<string, string>>({});
  const [order, setOrder] = useState<string[]>(data.categories.map((c) => c.id));
  const [isSaving, setIsSaving] = useState(false);
  const [isToolsOpen, setIsToolsOpen] = useState(false);
  const [customPercent, setCustomPercent] = useState("");
  const [leaveAmount, setLeaveAmount] = useState("");
  const [copyMonths, setCopyMonths] = useState("3");
  const [error, setError] = useState<string | null>(null);

  // Reset local edit/order state when a new month's data arrives — adjusting
  // state during render (React's own recommended alternative to an effect
  // here) rather than useEffect, since this only needs to run synchronously
  // with the prop change itself, not as a separate commit.
  const [loadedMonth, setLoadedMonth] = useState(data.month);
  if (data.month !== loadedMonth) {
    setLoadedMonth(data.month);
    setOrder(data.categories.map((c) => c.id));
    setEdits({});
  }

  const categoryNamesById = useMemo(() => new Map(data.categories.map((c) => [c.id, c.name])), [data.categories]);
  const existingByCategory = useMemo(
    () => new Map(data.existingBudgets.filter((b) => b.month === data.month).map((b) => [b.categoryId, b.amountCents])),
    [data.existingBudgets, data.month],
  );
  const previousByCategory = useMemo(
    () => new Map(data.existingBudgets.filter((b) => b.month === data.previousMonth).map((b) => [b.categoryId, b.amountCents])),
    [data.existingBudgets, data.previousMonth],
  );

  function getValue(categoryId: string): string {
    if (categoryId in edits) return edits[categoryId];
    return toAmountString(existingByCategory.get(categoryId) ?? 0);
  }
  function getCents(categoryId: string): number {
    return toCentsOrZero(getValue(categoryId));
  }
  function setCents(categoryId: string, cents: number) {
    setEdits((prev) => ({ ...prev, [categoryId]: toAmountString(cents) }));
  }

  const totalPlannedCents = order.reduce((sum, id) => sum + getCents(id), 0);
  const unallocatedCents = data.expectedIncomeCents - totalPlannedCents;
  const savingsRate = data.expectedIncomeCents > 0 ? Math.round((unallocatedCents / data.expectedIncomeCents) * 100) : null;
  const allocationPercent = data.expectedIncomeCents > 0 ? (totalPlannedCents / data.expectedIncomeCents) * 100 : 0;
  const unplannedIds = order.filter((id) => getCents(id) === 0);
  const editCount = Object.keys(edits).length;
  const isDirty = editCount > 0;

  const previousTotalPlannedCents = order.reduce((sum, id) => sum + (previousByCategory.get(id) ?? 0), 0);
  const previousSavingsRate =
    data.previousExpectedIncomeCents > 0
      ? Math.round(((data.previousExpectedIncomeCents - previousTotalPlannedCents) / data.previousExpectedIncomeCents) * 100)
      : null;
  const savingsRateDelta = savingsRate !== null && previousSavingsRate !== null ? savingsRate - previousSavingsRate : null;

  const insights: Insight[] = useMemo(
    () =>
      computeInsights({
        order,
        categoryNamesById,
        getCents,
        referenceExpenseAverages: data.referenceExpenseAverages,
        expectedIncomeCents: data.expectedIncomeCents,
        committedExpenseTotals: data.committedExpenseTotals,
        isCurrentMonth: data.isCurrentMonth,
        totalPlannedCents,
        unplannedCount: unplannedIds.length,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [order, categoryNamesById, edits, existingByCategory, data, totalPlannedCents, unplannedIds.length],
  );

  const divergences = useMemo(
    () => computeDivergences({ order, categoryNamesById, getCents, referenceExpenseAverages: data.referenceExpenseAverages }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [order, categoryNamesById, edits, existingByCategory, data.referenceExpenseAverages],
  );

  const monthDeltas = useMemo(
    () => computeMonthDeltas({ order, categoryNamesById, getCents, previousByCategory }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [order, categoryNamesById, edits, existingByCategory, previousByCategory],
  );

  const distribution = useMemo(
    () =>
      foldCategoryTotals(
        order.map((id) => ({ label: categoryNamesById.get(id) ?? "—", value: getCents(id) })).filter((d) => d.value > 0),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [order, categoryNamesById, edits, existingByCategory],
  );
  const CHART_COLORS = [colors.chart1, colors.chart2, colors.chart3, colors.chart4, colors.chart5, colors.vizSeries3, colors.vizOther];
  const pieData = distribution.map((d, i) => ({ value: d.value / 100, text: d.label, color: CHART_COLORS[i % CHART_COLORS.length] }));

  function distributeAmount(amountToDistribute: number) {
    const result = distributeWeighted(unplannedIds, data.referenceExpenseAverages, amountToDistribute);
    if (Object.keys(result).length === 0) return;
    setEdits((prev) => {
      const next = { ...prev };
      for (const [id, cents] of Object.entries(result)) next[id] = toAmountString(cents);
      return next;
    });
  }

  function handleAutoDistribute() {
    if (unplannedIds.length === 0 || unallocatedCents <= 0) return;
    Alert.alert(
      "Distribuir automaticamente",
      `Distribuir ${formatAmountCents(unallocatedCents)} por ${unplannedIds.length} categoria${unplannedIds.length === 1 ? "" : "s"} sem orçamento, usando a média dos últimos 3 meses.`,
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Distribuir", onPress: () => distributeAmount(unallocatedCents) },
      ],
    );
  }

  function handleDistributeLeaving() {
    let desiredRemainingCents = 0;
    try {
      desiredRemainingCents = toCentsOrZero(leaveAmount);
    } catch {
      desiredRemainingCents = 0;
    }
    distributeAmount(Math.max(0, unallocatedCents - desiredRemainingCents));
    setLeaveAmount("");
  }

  function handleAdjustAll(percent: number) {
    setEdits((prev) => {
      const next = { ...prev };
      for (const id of order) {
        const base = getCents(id) || data.referenceExpenseAverages[id] || 0;
        if (base > 0) next[id] = toAmountString(Math.max(0, Math.round(base * (1 + percent / 100))));
      }
      return next;
    });
  }

  function handleApplyAverages() {
    setEdits((prev) => {
      const next = { ...prev };
      for (const id of order) next[id] = toAmountString(data.referenceExpenseAverages[id] ?? 0);
      return next;
    });
  }

  function handleRoundValues() {
    setEdits((prev) => {
      const next = { ...prev };
      for (const id of order) {
        const cents = getCents(id);
        if (cents > 0) next[id] = toAmountString(Math.round(cents / 500) * 500);
      }
      return next;
    });
  }

  function handleCopyPreviousMonth() {
    if (previousByCategory.size === 0) return;
    setEdits((prev) => {
      const next = { ...prev };
      for (const [categoryId, cents] of previousByCategory) next[categoryId] = toAmountString(cents);
      return next;
    });
  }

  async function handleCopyForwardAndSave() {
    const n = Math.max(1, Math.min(24, Number.parseInt(copyMonths, 10) || 0));
    const monthsAhead: string[] = [];
    let cursor = monthParam;
    for (let i = 0; i < n; i++) {
      cursor = shiftMonthParam(cursor, 1);
      monthsAhead.push(`${cursor}-01`);
    }
    const currentEntries = order.filter((id) => getCents(id) > 0).map((id) => ({ categoryId: id, amount: getValue(id) }));
    const entries = [
      ...currentEntries.map((e) => ({ ...e, month: data.month })),
      ...monthsAhead.flatMap((m) => currentEntries.map((e) => ({ ...e, month: m }))),
    ];
    if (entries.length === 0) return;
    setIsSaving(true);
    setError(null);
    try {
      await apiFetch("/api/v1/budgets/batch", { method: "POST", body: JSON.stringify({ entries }) });
      setIsToolsOpen(false);
      onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsSaving(false);
    }
  }

  function handleClearPlanning() {
    setEdits((prev) => {
      const next = { ...prev };
      for (const id of order) next[id] = "";
      return next;
    });
  }

  async function persistOrder(nextOrder: string[]) {
    try {
      await apiFetch("/api/v1/categories/reorder", { method: "PATCH", body: JSON.stringify({ orderedIds: nextOrder }) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
      onReload();
    }
  }

  function handleResetOrder() {
    const alphabetical = [...order].sort((a, b) => (categoryNamesById.get(a) ?? "").localeCompare(categoryNamesById.get(b) ?? "", "pt"));
    setOrder(alphabetical);
    persistOrder(alphabetical);
    setIsToolsOpen(false);
  }

  async function handleSave() {
    const entries = order
      .filter((id) => id in edits || existingByCategory.has(id))
      .map((id) => ({ categoryId: id, month: data.month, amount: getValue(id) }));
    if (entries.length === 0) return;
    setIsSaving(true);
    setError(null);
    try {
      await apiFetch("/api/v1/budgets/batch", { method: "POST", body: JSON.stringify({ entries }) });
      setEdits({});
      onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <DraggableFlatList
        data={order.map((id) => ({ id, name: categoryNamesById.get(id) ?? "—" }))}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        onDragEnd={({ data: newOrder }) => {
          const nextOrder = newOrder.map((n) => n.id);
          setOrder(nextOrder);
          persistOrder(nextOrder);
        }}
        ListHeaderComponent={
          <View style={{ gap: spacing.md, marginBottom: spacing.sm }}>
            {error && <Text style={styles.error}>{error}</Text>}

            <Card style={styles.heroCard}>
              <Text style={styles.heroKicker}>Por atribuir</Text>
              <Text style={[styles.heroAmount, unallocatedCents < 0 && { color: colors.destructive }]}>
                {formatAmountCents(unallocatedCents)}
              </Text>
              {savingsRate !== null && (
                <Text style={[styles.heroSub, savingsRate < 0 && { color: colors.destructive, fontFamily: fontFamily.semibold }]}>
                  {savingsRate < 0 ? `${Math.abs(savingsRate)}% acima da receita esperada` : `${savingsRate}% da receita ainda por atribuir`}
                </Text>
              )}
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${Math.min(100, Math.max(0, allocationPercent))}%`, backgroundColor: unallocatedCents < 0 ? colors.destructive : colors.primary },
                  ]}
                />
              </View>
              <View style={styles.heroRow}>
                <Text style={styles.heroRowText}>{formatAmountCents(totalPlannedCents)} planeado</Text>
                <Text style={styles.heroRowText}>Receita {formatAmountCents(data.expectedIncomeCents)}</Text>
              </View>
              <View style={[styles.heroRow, { marginTop: 0 }]}>
                <Text style={styles.heroRowText}>Comprometido {formatAmountCents(Object.values(data.committedExpenseTotals).reduce((s, v) => s + v, 0))}</Text>
              </View>
            </Card>

            {pieData.length > 0 && (
              <Card style={styles.card}>
                <Text style={styles.sectionTitle}>Para onde vai o planeado</Text>
                <View style={styles.chartCenter}>
                  <PieChart data={pieData} donut radius={64} innerRadius={40} isAnimated animationDuration={400} />
                </View>
                <View style={styles.legend}>
                  {pieData.map((d) => (
                    <View key={d.text} style={styles.legendRow}>
                      <View style={[styles.legendDot, { backgroundColor: d.color }]} />
                      <Text style={styles.legendLabel} numberOfLines={1}>{d.text}</Text>
                      <Text style={styles.legendValue}>{formatAmountCents(d.value * 100)}</Text>
                    </View>
                  ))}
                </View>
              </Card>
            )}

            {insights.length > 0 && (
              <Card style={[styles.card, { backgroundColor: colors.muted }]}>
                <Text style={styles.sectionTitle}>Planeamento</Text>
                {insights.map((insight, i) => (
                  <Text
                    key={i}
                    style={[
                      styles.insightText,
                      insight.tone === "warning" && { color: colors.warning, fontFamily: fontFamily.medium },
                      insight.tone === "positive" && { color: colors.success },
                    ]}
                  >
                    {insight.text}
                  </Text>
                ))}
              </Card>
            )}

            <Button variant="outline" size="sm" onPress={() => setIsToolsOpen(true)}>
              Ferramentas
            </Button>
          </View>
        }
        renderItem={({ item, drag, isActive }: RenderItemParams<{ id: string; name: string }>) => {
          const value = getValue(item.id);
          const plannedCents = toCentsOrZero(value);
          const average = data.referenceExpenseAverages[item.id] ?? 0;
          const status = cardStatus(plannedCents, average);
          return (
            <Pressable
              onLongPress={() => {
                Haptics.selectionAsync();
                drag();
              }}
              disabled={isActive}
              style={[styles.catCardWrap, isActive && { opacity: 0.85 }]}
            >
              <Card style={styles.card}>
                <View style={styles.cardTop}>
                  <IconBadge categoryName={item.name} kind="expense" size={32} />
                  <Text style={styles.catTitle} numberOfLines={1}>{item.name}</Text>
                  <Ionicons name="reorder-three" size={20} color={colors.mutedForeground} />
                </View>
                <Input
                  value={value}
                  onChangeText={(text) => setEdits((prev) => ({ ...prev, [item.id]: text }))}
                  placeholder="0,00"
                  keyboardType="decimal-pad"
                  style={styles.amountInput}
                />
                <Text style={styles.catMeta}>
                  Média {average > 0 ? formatAmountCents(average) : "—"}
                  {status && (
                    <Text style={{ color: status.tone === "warn" ? colors.warning : colors.success, fontFamily: fontFamily.medium }}>
                      {" · "}{status.label}
                    </Text>
                  )}
                </Text>
                <View style={styles.quickRow}>
                  <Pressable onPress={() => setCents(item.id, Math.round((getCents(item.id) || average) * 1.1))}>
                    <Text style={styles.quickAction}>+10%</Text>
                  </Pressable>
                  <Pressable onPress={() => setCents(item.id, average)}>
                    <Text style={styles.quickAction}>Média</Text>
                  </Pressable>
                  <Pressable onPress={() => setCents(item.id, 0)}>
                    <Text style={styles.quickAction}>Limpar</Text>
                  </Pressable>
                </View>
              </Card>
            </Pressable>
          );
        }}
        ListFooterComponent={
          <View style={{ gap: spacing.md, marginTop: spacing.sm }}>
            {divergences.length > 0 && (
              <Card style={styles.card}>
                <Text style={styles.sectionTitle}>Onde estou a divergir?</Text>
                {divergences.map((d) => (
                  <View key={d.id} style={styles.deltaRow}>
                    <Text style={styles.catMeta} numberOfLines={1}>{d.name}</Text>
                    <Text style={[styles.deltaValue, { color: d.deltaCents > 0 ? colors.warning : colors.success }]}>
                      {d.deltaCents > 0 ? "+" : ""}
                      {formatAmountCents(d.deltaCents)}
                    </Text>
                  </View>
                ))}
              </Card>
            )}

            {previousByCategory.size > 0 && (
              <Card style={styles.card}>
                <Text style={styles.sectionTitle}>Vs. mês anterior</Text>
                <View style={styles.deltaRow}>
                  <Text style={styles.catMeta}>Total planeado</Text>
                  <Text
                    style={[
                      styles.deltaValue,
                      { color: totalPlannedCents - previousTotalPlannedCents > 0 ? colors.warning : totalPlannedCents - previousTotalPlannedCents < 0 ? colors.success : colors.foreground },
                    ]}
                  >
                    {totalPlannedCents - previousTotalPlannedCents > 0 ? "+" : ""}
                    {formatAmountCents(totalPlannedCents - previousTotalPlannedCents)}
                  </Text>
                </View>
                {savingsRateDelta !== null && (
                  <View style={styles.deltaRow}>
                    <Text style={styles.catMeta}>Taxa de poupança</Text>
                    <Text style={[styles.deltaValue, { color: savingsRateDelta < 0 ? colors.warning : savingsRateDelta > 0 ? colors.success : colors.foreground }]}>
                      {savingsRateDelta > 0 ? "+" : ""}
                      {savingsRateDelta} p.p.
                    </Text>
                  </View>
                )}
                {monthDeltas.map((d) => (
                  <View key={d.id} style={styles.deltaRow}>
                    <Text style={styles.catMeta} numberOfLines={1}>{d.name}</Text>
                    <Text style={styles.deltaValueMuted}>
                      {d.deltaCents > 0 ? "+" : ""}
                      {formatAmountCents(d.deltaCents)}
                    </Text>
                  </View>
                ))}
              </Card>
            )}

            {data.timeline.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
                {data.timeline.map((t) => (
                  <View key={t.param} style={[styles.timelineChip, t.isCurrent && { borderColor: colors.primary }]}>
                    <Text style={styles.timelineLabel}>{t.shortLabel}</Text>
                    <Text style={styles.timelineValue}>{t.totalCents !== null ? formatAmountCents(t.totalCents) : "—"}</Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        }
      />

      <View style={[styles.saveBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={styles.saveBarText}>
          {isDirty ? `${editCount} alteraç${editCount === 1 ? "ão" : "ões"} por guardar` : "Sem alterações por guardar"}
        </Text>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          {isDirty && (
            <Button variant="ghost" size="sm" onPress={() => setEdits({})}>
              Repor
            </Button>
          )}
          <Button size="sm" onPress={handleSave} disabled={!isDirty} loading={isSaving}>
            Guardar
          </Button>
        </View>
      </View>

      <Modal visible={isToolsOpen} transparent animationType="slide" onRequestClose={() => setIsToolsOpen(false)}>
        <Pressable style={[styles.sheetBackdrop, { backgroundColor: colors.overlay }]} onPress={() => setIsToolsOpen(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.card }]} onPress={(e) => e.stopPropagation()}>
            <ScrollView contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.xl }}>
              <Text style={styles.sheetTitle}>Ferramentas</Text>

              <View>
                <Text style={styles.sheetLabel}>Ajustar</Text>
                <View style={styles.sheetButtonRow}>
                  {[5, 10, 15, -10].map((pct) => (
                    <Button key={pct} size="sm" variant="outline" onPress={() => handleAdjustAll(pct)}>
                      {pct > 0 ? `+${pct}%` : `${pct}%`}
                    </Button>
                  ))}
                </View>
                <View style={styles.sheetInlineRow}>
                  <Input value={customPercent} onChangeText={setCustomPercent} placeholder="%" keyboardType="decimal-pad" style={{ width: 80 }} />
                  <Button
                    size="sm"
                    variant="outline"
                    onPress={() => {
                      const value = Number.parseFloat(customPercent.replace(",", "."));
                      if (!Number.isNaN(value)) handleAdjustAll(value);
                      setCustomPercent("");
                    }}
                  >
                    Aplicar
                  </Button>
                </View>
                <View style={styles.sheetButtonRow}>
                  <Button size="sm" variant="outline" onPress={handleApplyAverages}>
                    Aplicar médias
                  </Button>
                  <Button size="sm" variant="outline" onPress={handleRoundValues}>
                    Arredondar a €5
                  </Button>
                </View>
              </View>

              <View>
                <Text style={styles.sheetLabel}>Copiar</Text>
                <Button size="sm" variant="outline" onPress={handleCopyPreviousMonth} disabled={previousByCategory.size === 0}>
                  Copiar mês anterior
                </Button>
                <View style={styles.sheetInlineRow}>
                  <Input value={copyMonths} onChangeText={setCopyMonths} keyboardType="number-pad" style={{ width: 60 }} />
                  <Text style={styles.sheetHint}>meses seguintes</Text>
                  <Button size="sm" variant="outline" onPress={handleCopyForwardAndSave} loading={isSaving}>
                    Copiar e guardar
                  </Button>
                </View>
              </View>

              <View>
                <Text style={styles.sheetLabel}>Alocar</Text>
                <Button size="sm" onPress={handleAutoDistribute} disabled={unallocatedCents <= 0 || unplannedIds.length === 0}>
                  Distribuir automaticamente
                </Button>
                <View style={styles.sheetInlineRow}>
                  <Text style={styles.sheetHint}>Deixar</Text>
                  <Input value={leaveAmount} onChangeText={setLeaveAmount} placeholder="0,00" keyboardType="decimal-pad" style={{ width: 80 }} />
                  <Button size="sm" variant="outline" onPress={handleDistributeLeaving}>
                    Aplicar
                  </Button>
                </View>
              </View>

              <View>
                <Text style={styles.sheetLabel}>Categorias</Text>
                <View style={styles.sheetButtonRow}>
                  <Button size="sm" variant="outline" onPress={handleClearPlanning}>
                    Limpar planeamento
                  </Button>
                  <Button size="sm" variant="outline" onPress={handleResetOrder}>
                    Repor ordem
                  </Button>
                </View>
              </View>

              <Button variant="ghost" size="sm" onPress={() => setIsToolsOpen(false)}>
                Fechar
              </Button>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    listContent: { paddingHorizontal: spacing.lg, paddingBottom: 96 },
    error: { color: colors.destructive, fontFamily: fontFamily.regular },
    card: { gap: spacing.sm },
    heroCard: { gap: 2 },
    heroKicker: { fontFamily: fontFamily.semibold, fontSize: 11, letterSpacing: 0.4, textTransform: "uppercase", color: colors.mutedForeground },
    heroAmount: { fontFamily: fontFamily.bold, fontSize: 30, color: colors.foreground },
    heroSub: { fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground, marginBottom: spacing.sm },
    progressTrack: { height: 6, borderRadius: radius.sm, backgroundColor: colors.muted, overflow: "hidden", marginVertical: spacing.sm },
    progressFill: { height: "100%", borderRadius: radius.sm },
    heroRow: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.xs },
    heroRowText: { fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground },
    sectionTitle: { fontFamily: fontFamily.semibold, fontSize: 13, color: colors.secondaryForeground },
    chartCenter: { alignItems: "center", marginVertical: spacing.sm },
    legend: { gap: spacing.xs },
    legendRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
    legendLabel: { flex: 1, fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground },
    legendValue: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.foreground },
    insightText: { fontFamily: fontFamily.regular, fontSize: 13, color: colors.foreground },
    catCardWrap: { marginBottom: spacing.sm },
    cardTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    catTitle: { flex: 1, fontFamily: fontFamily.semibold, fontSize: 15, color: colors.foreground },
    amountInput: { fontFamily: fontFamily.semibold, fontSize: 17 },
    catMeta: { fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground },
    quickRow: { flexDirection: "row", gap: spacing.md },
    quickAction: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.mutedForeground },
    deltaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
    deltaValue: { fontFamily: fontFamily.semibold, fontSize: 13 },
    deltaValueMuted: { fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground },
    timelineChip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, alignItems: "center", minWidth: 76 },
    timelineLabel: { fontFamily: fontFamily.medium, fontSize: 11, color: colors.mutedForeground, textTransform: "capitalize" },
    timelineValue: { fontFamily: fontFamily.semibold, fontSize: 13, color: colors.foreground, marginTop: 2 },
    saveBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderTopWidth: StyleSheet.hairlineWidth,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    saveBarText: { fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground, flex: 1 },
    sheetBackdrop: { flex: 1, justifyContent: "flex-end" },
    sheet: { borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, padding: spacing.xl, maxHeight: "80%" },
    sheetTitle: { fontFamily: fontFamily.bold, fontSize: 18, color: colors.foreground },
    sheetLabel: { fontFamily: fontFamily.semibold, fontSize: 12, color: colors.mutedForeground, marginBottom: spacing.sm, textTransform: "uppercase" },
    sheetButtonRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.sm },
    sheetInlineRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
    sheetHint: { fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground },
  });
}
