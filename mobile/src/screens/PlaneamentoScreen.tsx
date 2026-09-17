import { useCallback, useState } from "react";
import { useFocusEffect, useRoute, type RouteProp } from "@react-navigation/native";
import type { MaisStackParamList } from "../navigation/MaisStackNavigator";
import { FlatList, Pressable, RefreshControl, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { PieChart } from "react-native-gifted-charts";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents } from "../lib/format";
import { resolveMonth } from "../lib/month";
import { foldCategoryTotals } from "../lib/planningLogic";
import type { PlanningData, PlanningTrackingRow, RecurringCandidate } from "../api/types";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, radius, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { Chip } from "../components/ui/Chip";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";
import { StatusChip, type StatusTone } from "../components/ui/StatusChip";
import { IconBadge } from "../components/ui/IconBadge";
import { PlanearTab } from "./PlaneamentoPlanearTab";

type Tab = "acompanhar" | "planear";

export function PlaneamentoScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const route = useRoute<RouteProp<MaisStackParamList, "Planeamento">>();
  const [monthParam, setMonthParam] = useState<string | undefined>(undefined);
  const [data, setData] = useState<PlanningData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>(route.params?.vista ?? "acompanhar");
  const month = resolveMonth(monthParam);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await apiFetch<PlanningData>(`/api/v1/planning?month=${month.key}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    }
  }, [month.key]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function goToMonth(param: string) {
    setData(null);
    setMonthParam(param);
    setActiveTab(resolveMonth(param).isCurrent ? "acompanhar" : "planear");
  }

  async function handleRefresh() {
    setIsRefreshing(true);
    await load();
    setIsRefreshing(false);
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => goToMonth(month.prevParam)} hitSlop={8} accessibilityLabel="Mês anterior">
          <Ionicons name="chevron-back" size={22} color={colors.foreground} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.monthLabel}>{month.label}</Text>
          {month.isCurrent && <StatusChip label="Mês atual" tone="neutral" />}
        </View>
        <Pressable onPress={() => goToMonth(month.nextParam)} hitSlop={8} accessibilityLabel="Mês seguinte">
          <Ionicons name="chevron-forward" size={22} color={colors.foreground} />
        </Pressable>
      </View>

      <View style={styles.tabRow}>
        <Chip label="Acompanhar" selected={activeTab === "acompanhar"} onPress={() => setActiveTab("acompanhar")} />
        <Chip label="Planear" selected={activeTab === "planear"} onPress={() => setActiveTab("planear")} />
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      {!data ? (
        <SkeletonList rows={4} rowHeight={80} />
      ) : activeTab === "acompanhar" ? (
        <AcompanharTab data={data} isRefreshing={isRefreshing} onRefresh={handleRefresh} onReload={load} />
      ) : (
        <PlanearTab data={data} monthParam={month.key} onReload={load} />
      )}
    </View>
  );
}

function trackingStatus(ratio: number): { label: string; tone: StatusTone } {
  if (ratio >= 1) return { label: "Excedido", tone: "danger" };
  if (ratio >= 0.8) return { label: "Perto do limite", tone: "warning" };
  return { label: "Dentro do limite", tone: "good" };
}

function AcompanharTab({
  data,
  isRefreshing,
  onRefresh,
  onReload,
}: {
  data: PlanningData;
  isRefreshing: boolean;
  onRefresh: () => void;
  onReload: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const CHART_COLORS = [colors.chart1, colors.chart2, colors.chart3, colors.chart4, colors.chart5, colors.vizSeries3, colors.vizOther];

  const distribution = foldCategoryTotals(data.tracking.filter((r) => r.spentCents > 0).map((r) => ({ label: r.categoryName, value: r.spentCents })));
  const pieData = distribution.map((d, i) => ({ value: d.value / 100, text: d.label, color: CHART_COLORS[i % CHART_COLORS.length] }));

  return (
    <FlatList
      data={data.tracking}
      keyExtractor={(r) => r.categoryId}
      contentContainerStyle={styles.listContent}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      ListHeaderComponent={
        pieData.length > 0 ? (
          <Card style={[styles.card, styles.chartCard]}>
            <Text style={styles.sectionTitle}>Onde foi o dinheiro</Text>
            <View style={styles.chartCenter}>
              <PieChart data={pieData} donut radius={70} innerRadius={44} isAnimated animationDuration={400} />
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
        ) : null
      }
      ListEmptyComponent={
        <EmptyState icon="pie-chart-outline" text="Ainda não tem um plano para este mês. Mude para o separador Planear para começar." />
      }
      renderItem={({ item }) => <TrackingRow row={item} month={data.month} onReload={onReload} />}
      ListFooterComponent={<RecurringCard recurring={data.recurring} />}
    />
  );
}

function TrackingRow({ row, month, onReload }: { row: PlanningTrackingRow; month: string; onReload: () => void }) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const [isTogglingRollover, setIsTogglingRollover] = useState(false);

  const effectiveBudget = row.amountPlannedCents + row.carryCents;
  const ratio = effectiveBudget > 0 ? row.spentCents / effectiveBudget : 0;
  const status = trackingStatus(ratio);
  const atRisk = row.forecastCents !== null && ratio <= 1 && row.forecastCents > effectiveBudget;

  async function handleRolloverChange(value: boolean) {
    setIsTogglingRollover(true);
    try {
      await apiFetch("/api/v1/budgets/rollover", {
        method: "PATCH",
        body: JSON.stringify({ categoryId: row.categoryId, month, rollover: value }),
      });
    } finally {
      setIsTogglingRollover(false);
      onReload();
    }
  }

  return (
    <Card style={[styles.card, styles.trackingCard]}>
      <View style={styles.cardTop}>
        <IconBadge categoryName={row.categoryName} kind="expense" size={36} />
        <View style={styles.cardTopText}>
          <Text style={styles.cardTitle}>{row.categoryName}</Text>
          <Text style={styles.cardAmount}>
            {formatAmountCents(row.spentCents)} de {formatAmountCents(effectiveBudget)}
            {row.carryCents > 0 && <Text style={{ color: colors.success }}> (+{formatAmountCents(row.carryCents)})</Text>}
          </Text>
        </View>
        <StatusChip label={status.label} tone={status.tone} />
      </View>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${Math.min(1, ratio) * 100}%`, backgroundColor: ratio >= 1 ? colors.destructive : ratio >= 0.8 ? colors.warning : colors.primary },
          ]}
        />
      </View>
      <View style={styles.rowBottom}>
        {row.forecastCents !== null ? (
          <Text style={[styles.forecastText, atRisk && { color: colors.warning }]}>
            Previsão: {formatAmountCents(row.forecastCents)}{atRisk ? " · risco de exceder" : ""}
          </Text>
        ) : (
          <View />
        )}
        <View style={styles.rolloverRow}>
          <Text style={styles.rolloverLabel}>Transportar</Text>
          <Switch
            value={row.rollover}
            onValueChange={handleRolloverChange}
            disabled={isTogglingRollover}
            trackColor={{ true: colors.primary, false: colors.muted }}
          />
        </View>
      </View>
    </Card>
  );
}

function RecurringCard({ recurring }: { recurring: RecurringCandidate[] }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Despesas recorrentes detetadas</Text>
      {recurring.length === 0 ? (
        <Text style={styles.emptyHint}>Sem despesas recorrentes detetadas ainda.</Text>
      ) : (
        <Card style={[styles.card, { padding: 0 }]}>
          {recurring.slice(0, 8).map((r, i) => (
            <View key={r.key} style={[styles.recurringRow, i === Math.min(recurring.length, 8) - 1 && { borderBottomWidth: 0 }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.cardTitle} numberOfLines={1}>{r.description}</Text>
                <Text style={styles.cardAmount}>{r.categoryName ?? "Sem categoria"} · {r.occurrences}x</Text>
              </View>
              <Text style={[styles.cardTitle, { color: "#dc2626" }]}>{formatAmountCents(r.averageAmountCents)}</Text>
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, paddingTop: spacing.lg },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, marginBottom: spacing.md },
    headerCenter: { alignItems: "center", gap: 4 },
    monthLabel: { fontFamily: fontFamily.bold, fontSize: 18, color: colors.foreground, textTransform: "capitalize" },
    tabRow: { flexDirection: "row", gap: spacing.sm, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
    error: { color: colors.destructive, fontFamily: fontFamily.regular, marginHorizontal: spacing.lg, marginBottom: spacing.sm },
    listContent: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.sm },
    card: { gap: spacing.sm },
    chartCard: { marginBottom: spacing.md },
    chartCenter: { alignItems: "center", marginVertical: spacing.sm },
    legend: { gap: spacing.xs },
    legendRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
    legendLabel: { flex: 1, fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground },
    legendValue: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.foreground },
    trackingCard: { marginBottom: 0 },
    cardTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
    cardTopText: { flex: 1, minWidth: 0 },
    cardTitle: { fontFamily: fontFamily.semibold, fontSize: 15, color: colors.foreground },
    cardAmount: { fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground, marginTop: 2 },
    progressTrack: { height: 6, borderRadius: radius.sm, backgroundColor: colors.muted, overflow: "hidden" },
    progressFill: { height: "100%", borderRadius: radius.sm },
    rowBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    forecastText: { fontFamily: fontFamily.regular, fontSize: 11, color: colors.mutedForeground, flex: 1 },
    rolloverRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
    rolloverLabel: { fontFamily: fontFamily.regular, fontSize: 11, color: colors.mutedForeground },
    section: { marginTop: spacing.md },
    sectionTitle: { fontFamily: fontFamily.semibold, fontSize: 13, color: colors.secondaryForeground, marginBottom: spacing.sm },
    emptyHint: { fontFamily: fontFamily.regular, fontSize: 13, color: colors.mutedForeground },
    recurringRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
  });
}
