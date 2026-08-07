import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { LineChart, PieChart } from "react-native-gifted-charts";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents, formatDate } from "../lib/format";
import type { FullDashboard, Insight } from "../api/types";
import { colors, radius, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { ScreenHeader } from "../components/ui/ScreenHeader";

const CHART_COLORS = [colors.chart1, colors.chart2, colors.chart3, colors.chart4, colors.chart5, colors.vizSeries3, colors.vizOther];

const TONE_COLORS: Record<Insight["tone"], string> = {
  positive: colors.success,
  negative: colors.destructive,
  neutral: colors.mutedForeground,
};

export function PainelScreen() {
  const [dashboard, setDashboard] = useState<FullDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setDashboard(await apiFetch<FullDashboard>("/api/v1/dashboard/full"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function handleRefresh() {
    setIsRefreshing(true);
    await load();
    setIsRefreshing(false);
  }

  if (!dashboard && !error) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const pieData = dashboard?.categorySpend
    .filter((c) => c.valueCents > 0)
    .slice(0, 7)
    .map((c, i) => ({ value: c.valueCents / 100, text: c.label, color: CHART_COLORS[i % CHART_COLORS.length] }));

  const flowIncomeData = dashboard?.flows12mo.map((f) => ({ value: f.incomeCents / 100, label: f.label }));
  const flowExpenseData = dashboard?.flows12mo.map((f) => ({ value: f.expensesCents / 100, label: f.label }));
  const balanceData = dashboard?.balancePoints.map((p) => ({ value: p.valueCents / 100, label: p.label }));

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
    >
      <ScreenHeader title="Painel" kicker={dashboard?.monthLabel} />

      {error && <Text style={styles.error}>{error}</Text>}

      {dashboard && (
        <>
          <View style={styles.heroCard}>
            <Text style={styles.heroLabel}>Saldo total</Text>
            <Text style={styles.heroValue}>{formatAmountCents(dashboard.netWorthCents)}</Text>
            {dashboard.netWorthDeltaPct !== null && (
              <Text style={styles.heroDelta}>
                {dashboard.netWorthDeltaPct >= 0 ? "+" : ""}
                {Math.round(dashboard.netWorthDeltaPct)}% vs. mês anterior
              </Text>
            )}
          </View>

          <View style={styles.kpiRow}>
            <View style={styles.kpiTile}>
              <Text style={styles.kpiLabel}>Receitas</Text>
              <Text style={styles.kpiValue}>{formatAmountCents(dashboard.thisMonth.incomeCents)}</Text>
            </View>
            <View style={styles.kpiTile}>
              <Text style={styles.kpiLabel}>Despesas</Text>
              <Text style={styles.kpiValue}>{formatAmountCents(dashboard.thisMonth.expensesCents)}</Text>
            </View>
          </View>

          {dashboard.insights.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Destaques</Text>
              {dashboard.insights.map((insight) => (
                <View key={insight.id} style={styles.insightRow}>
                  <View style={[styles.insightDot, { backgroundColor: TONE_COLORS[insight.tone] }]} />
                  <Text style={styles.insightText}>{insight.text}</Text>
                </View>
              ))}
            </View>
          )}

          {pieData && pieData.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Despesas por categoria</Text>
              <View style={styles.chartCenter}>
                <PieChart data={pieData} donut radius={80} innerRadius={50} />
              </View>
              <View style={styles.legend}>
                {pieData.map((d) => (
                  <View key={d.text} style={styles.legendRow}>
                    <View style={[styles.legendDot, { backgroundColor: d.color }]} />
                    <Text style={styles.legendLabel}>{d.text}</Text>
                    <Text style={styles.legendValue}>{formatAmountCents(d.value * 100)}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {flowIncomeData && flowExpenseData && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Receitas vs. despesas (12 meses)</Text>
              <View style={styles.chartWrap}>
                <LineChart
                  data={flowIncomeData}
                  data2={flowExpenseData}
                  color={colors.vizSeries1}
                  color2={colors.vizSeries2}
                  thickness={2}
                  hideDataPoints
                  height={140}
                  spacing={26}
                  initialSpacing={8}
                  yAxisTextStyle={styles.axisText}
                  xAxisLabelTextStyle={styles.axisText}
                  noOfSections={3}
                />
              </View>
              <View style={styles.legendInline}>
                <View style={styles.legendInlineItem}>
                  <View style={[styles.legendDot, { backgroundColor: colors.vizSeries1 }]} />
                  <Text style={styles.legendLabel}>Receitas</Text>
                </View>
                <View style={styles.legendInlineItem}>
                  <View style={[styles.legendDot, { backgroundColor: colors.vizSeries2 }]} />
                  <Text style={styles.legendLabel}>Despesas</Text>
                </View>
              </View>
            </View>
          )}

          {balanceData && balanceData.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Saldo ao longo do tempo</Text>
              <View style={styles.chartWrap}>
                <LineChart
                  data={balanceData}
                  areaChart
                  color={colors.primary}
                  startFillColor={colors.primary}
                  endFillColor={colors.primary}
                  startOpacity={0.25}
                  endOpacity={0.02}
                  thickness={2}
                  hideDataPoints
                  height={120}
                  spacing={26}
                  initialSpacing={8}
                  yAxisTextStyle={styles.axisText}
                  xAxisLabelTextStyle={styles.axisText}
                  noOfSections={3}
                />
              </View>
            </View>
          )}

          {dashboard.upcomingBills.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Contas a pagar</Text>
              <Card style={styles.card}>
                {dashboard.upcomingBills.map((bill, i) => (
                  <View key={bill.key} style={[styles.row, i === dashboard.upcomingBills.length - 1 && styles.rowLast]}>
                    <Text style={styles.rowLabel} numberOfLines={1}>
                      {bill.description}
                    </Text>
                    <View style={styles.rowRight}>
                      <Text style={styles.rowValue}>{formatAmountCents(bill.averageAmountCents)}</Text>
                      <Text style={styles.rowSubLabel}>{formatDate(bill.nextDate)}</Text>
                    </View>
                  </View>
                ))}
              </Card>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl * 1.5 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  error: { color: colors.destructive, marginBottom: spacing.md, fontFamily: "Inter_400Regular" },
  heroCard: { backgroundColor: colors.primary, borderRadius: radius.xl, padding: spacing.xl, marginBottom: spacing.md },
  heroLabel: { color: colors.primaryForeground, opacity: 0.85, fontFamily: "Inter_400Regular", fontSize: 13, marginBottom: spacing.xs },
  heroValue: { color: colors.primaryForeground, fontFamily: "Inter_700Bold", fontSize: 32 },
  heroDelta: { color: colors.primaryForeground, opacity: 0.85, fontFamily: "Inter_400Regular", fontSize: 12, marginTop: spacing.sm },
  kpiRow: { flexDirection: "row", gap: spacing.md, marginBottom: spacing.xl },
  kpiTile: { flex: 1, backgroundColor: colors.muted, borderRadius: radius.lg, padding: spacing.md },
  kpiLabel: { fontFamily: "Inter_400Regular", fontSize: 12, color: colors.mutedForeground, marginBottom: spacing.xs },
  kpiValue: { fontFamily: "Inter_600SemiBold", fontSize: 18, color: colors.foreground },
  section: { marginBottom: spacing.xxl },
  sectionTitle: { fontFamily: "Inter_600SemiBold", fontSize: 15, marginBottom: spacing.md, color: colors.foreground },
  insightRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, paddingVertical: spacing.xs },
  insightDot: { width: 6, height: 6, borderRadius: 3, marginTop: 6 },
  insightText: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 13, color: colors.secondaryForeground, lineHeight: 18 },
  chartCenter: { alignItems: "center", marginBottom: spacing.md },
  chartWrap: { marginLeft: -8 },
  axisText: { color: colors.mutedForeground, fontSize: 9 },
  legend: { gap: spacing.sm },
  legendRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 13, color: colors.secondaryForeground },
  legendValue: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: colors.foreground },
  legendInline: { flexDirection: "row", gap: spacing.lg, marginTop: spacing.md, justifyContent: "center" },
  legendInlineItem: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  card: { padding: 0, overflow: "hidden" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  rowLast: { borderBottomWidth: 0 },
  rowLabel: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 14, color: colors.foreground },
  rowRight: { alignItems: "flex-end" },
  rowValue: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: colors.foreground },
  rowSubLabel: { fontFamily: "Inter_400Regular", fontSize: 11, color: colors.mutedForeground, marginTop: 1 },
});
