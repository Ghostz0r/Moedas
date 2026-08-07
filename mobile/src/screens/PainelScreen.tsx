import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { LineChart, PieChart } from "react-native-gifted-charts";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents, formatDate } from "../lib/format";
import type { FullDashboard, Insight } from "../api/types";

const CHART_COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#dc2626", "#7c3aed", "#0891b2", "#9ca3af"];

const TONE_COLORS: Record<Insight["tone"], string> = {
  positive: "#16a34a",
  negative: "#dc2626",
  neutral: "#6b7280",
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
        <ActivityIndicator />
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
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
    >
      <Text style={styles.title}>Painel</Text>
      {dashboard && <Text style={styles.kicker}>{dashboard.monthLabel}</Text>}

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
                  color="#16a34a"
                  color2="#dc2626"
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
                  <View style={[styles.legendDot, { backgroundColor: "#16a34a" }]} />
                  <Text style={styles.legendLabel}>Receitas</Text>
                </View>
                <View style={styles.legendInlineItem}>
                  <View style={[styles.legendDot, { backgroundColor: "#dc2626" }]} />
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
                  color="#2563eb"
                  startFillColor="#2563eb"
                  endFillColor="#2563eb"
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
              <View style={styles.card}>
                {dashboard.upcomingBills.map((bill) => (
                  <View key={bill.key} style={styles.row}>
                    <Text style={styles.rowLabel} numberOfLines={1}>
                      {bill.description}
                    </Text>
                    <View style={styles.rowRight}>
                      <Text style={styles.rowValue}>{formatAmountCents(bill.averageAmountCents)}</Text>
                      <Text style={styles.rowSubLabel}>{formatDate(bill.nextDate)}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  title: { fontSize: 24, fontWeight: "700" },
  kicker: { fontSize: 13, color: "#2563eb", fontWeight: "600", marginBottom: 16, textTransform: "capitalize" },
  error: { color: "#dc2626", marginBottom: 12 },
  heroCard: { backgroundColor: "#2563eb", borderRadius: 16, padding: 20, marginBottom: 12 },
  heroLabel: { color: "#dbeafe", fontSize: 13, marginBottom: 4 },
  heroValue: { color: "#fff", fontSize: 32, fontWeight: "700" },
  heroDelta: { color: "#dbeafe", fontSize: 12, marginTop: 6 },
  kpiRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
  kpiTile: { flex: 1, backgroundColor: "#f3f4f6", borderRadius: 12, padding: 14 },
  kpiLabel: { fontSize: 12, color: "#6b7280", marginBottom: 4 },
  kpiValue: { fontSize: 18, fontWeight: "600", color: "#111827" },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 15, fontWeight: "600", marginBottom: 10, color: "#111827" },
  insightRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingVertical: 6 },
  insightDot: { width: 6, height: 6, borderRadius: 3, marginTop: 6 },
  insightText: { flex: 1, fontSize: 13, color: "#374151", lineHeight: 18 },
  chartCenter: { alignItems: "center", marginBottom: 12 },
  chartWrap: { marginLeft: -8 },
  axisText: { color: "#9ca3af", fontSize: 9 },
  legend: { gap: 6 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { flex: 1, fontSize: 13, color: "#374151" },
  legendValue: { fontSize: 13, fontWeight: "600", color: "#111827" },
  legendInline: { flexDirection: "row", gap: 16, marginTop: 12, justifyContent: "center" },
  legendInlineItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  card: { backgroundColor: "#f9fafb", borderRadius: 12, padding: 4 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#e5e7eb",
    gap: 8,
  },
  rowLabel: { flex: 1, fontSize: 14, color: "#111827" },
  rowRight: { alignItems: "flex-end" },
  rowValue: { fontSize: 14, fontWeight: "600", color: "#111827" },
  rowSubLabel: { fontSize: 11, color: "#6b7280", marginTop: 1 },
});
