import { useCallback, useState } from "react";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { LineChart, PieChart } from "react-native-gifted-charts";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents, formatDate } from "../lib/format";
import type { FullDashboard, Insight } from "../api/types";
import type { RootTabParamList } from "../navigation/RootNavigator";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, radius, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import { Sparkline } from "../components/ui/Sparkline";
import { SkeletonList } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";

const INSIGHT_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  alert: "warning",
  bill: "receipt",
  goal: "flag",
  "piggy-bank": "wallet",
  receipt: "document-text",
  subscription: "repeat",
  "trend-up": "trending-up",
  "trend-down": "trending-down",
  "wallet-warning": "alert-circle",
};

const HERO_CARD_HEIGHT = 190;

export function PainelScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const navigation = useNavigation<BottomTabNavigationProp<RootTabParamList, "Painel">>();
  const { width: screenWidth } = useWindowDimensions();
  const heroCardWidth = screenWidth - spacing.lg * 2;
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
      <View style={styles.container}>
        <ScreenHeader title="Painel" />
        <SkeletonList rows={5} rowHeight={64} />
      </View>
    );
  }

  const CHART_COLORS = [colors.chart1, colors.chart2, colors.chart3, colors.chart4, colors.chart5, colors.vizSeries3, colors.vizOther];
  const TONE_COLORS: Record<Insight["tone"], string> = {
    positive: colors.success,
    negative: colors.destructive,
    neutral: colors.mutedForeground,
  };

  const pieData = dashboard?.categorySpend
    .filter((c) => c.valueCents > 0)
    .slice(0, 7)
    .map((c, i) => ({ value: c.valueCents / 100, text: c.label, color: CHART_COLORS[i % CHART_COLORS.length] }));

  const flowIncomeData = dashboard?.flows12mo.map((f) => ({ value: f.incomeCents / 100, label: f.label }));
  const flowExpenseData = dashboard?.flows12mo.map((f) => ({ value: f.expensesCents / 100, label: f.label }));
  const balanceData = dashboard?.balancePoints.map((p) => ({ value: p.valueCents / 100, label: p.label }));
  const sparklineData = dashboard?.balancePoints.slice(-12).map((p) => ({ value: p.valueCents }));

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
          <LinearGradient
            colors={[colors.primary, colors.chart3]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.heroCard, { height: HERO_CARD_HEIGHT }]}
          >
            {sparklineData && sparklineData.length >= 2 && (
              <View style={styles.heroChartBg} pointerEvents="none">
                <Sparkline data={sparklineData} color="#ffffff" width={heroCardWidth} height={HERO_CARD_HEIGHT} />
              </View>
            )}
            <View style={styles.heroContent}>
              <Text style={styles.heroLabel}>Saldo total</Text>
              <Text style={styles.heroValue}>{formatAmountCents(dashboard.netWorthCents)}</Text>
              {dashboard.netWorthDeltaPct !== null && (
                <View style={styles.heroDeltaBadge}>
                  <Ionicons name={dashboard.netWorthDeltaPct >= 0 ? "arrow-up" : "arrow-down"} size={11} color="#fff" />
                  <Text style={styles.heroDelta}>{Math.abs(Math.round(dashboard.netWorthDeltaPct))}% vs. mês anterior</Text>
                </View>
              )}
            </View>
          </LinearGradient>

          <View style={styles.quickActions}>
            <QuickAction
              icon="add-circle"
              label="Adicionar"
              onPress={() => navigation.navigate("Transações", { screen: "TransacoesList", params: { openCreate: true } })}
            />
            <QuickAction icon="pie-chart" label="Planeamento" onPress={() => navigation.navigate("Mais", { screen: "Planeamento" })} />
            <QuickAction icon="wallet" label="Contas" onPress={() => navigation.navigate("Contas")} />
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
                <Card key={insight.id} style={[styles.insightCard, { borderLeftColor: TONE_COLORS[insight.tone] }]}>
                  <View style={[styles.insightIconWrap, { backgroundColor: `${TONE_COLORS[insight.tone]}1f` }]}>
                    <Ionicons name={INSIGHT_ICONS[insight.icon] ?? "information-circle"} size={17} color={TONE_COLORS[insight.tone]} />
                  </View>
                  <Text style={styles.insightText}>{insight.text}</Text>
                </Card>
              ))}
            </View>
          )}

          {pieData && pieData.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Despesas por categoria</Text>
              <Card style={styles.chartCard}>
                <View style={styles.chartCenter}>
                  <PieChart data={pieData} donut radius={80} innerRadius={50} isAnimated animationDuration={500} />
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
              </Card>
            </View>
          )}

          {flowIncomeData && flowExpenseData && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Receitas vs. despesas (12 meses)</Text>
              <Card style={styles.chartCard}>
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
                    yAxisColor={colors.border}
                    xAxisColor={colors.border}
                    noOfSections={3}
                    isAnimated
                    animationDuration={500}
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
              </Card>
            </View>
          )}

          {balanceData && balanceData.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Saldo ao longo do tempo</Text>
              <Card style={styles.chartCard}>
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
                    yAxisColor={colors.border}
                    xAxisColor={colors.border}
                    noOfSections={3}
                    isAnimated
                    animationDuration={500}
                  />
                </View>
              </Card>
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

          {dashboard.insights.length === 0 &&
            (!pieData || pieData.length === 0) &&
            dashboard.upcomingBills.length === 0 && (
              <EmptyState icon="stats-chart-outline" text="Registe algumas transações para ver o seu painel ganhar vida." />
            )}
        </>
      )}
    </ScrollView>
  );
}

function QuickAction({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      style={styles.quickAction}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={styles.quickActionIcon}>
        <Ionicons name={icon} size={20} color={colors.primary} />
      </View>
      <Text style={styles.quickActionLabel}>{label}</Text>
    </Pressable>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxl * 1.5 },
    error: { color: colors.destructive, marginBottom: spacing.md, fontFamily: fontFamily.regular },
    heroCard: { borderRadius: radius.xl, padding: spacing.xl, marginBottom: spacing.md, overflow: "hidden", justifyContent: "flex-end" },
    heroChartBg: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0.9 },
    heroContent: {},
    // Deliberately hardcoded white, not colors.primaryForeground — that
    // token is calibrated for text on the *button* primary color, which in
    // dark mode is near-black (correct for a light-blue button, wrong on
    // this always-blue-toned gradient background).
    heroLabel: { color: "#ffffff", opacity: 0.85, fontFamily: fontFamily.regular, fontSize: 13, marginBottom: spacing.xs },
    heroValue: { color: "#ffffff", fontFamily: fontFamily.bold, fontSize: 32 },
    heroDeltaBadge: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: spacing.sm },
    heroDelta: { color: "#ffffff", opacity: 0.9, fontFamily: fontFamily.medium, fontSize: 12 },
    quickActions: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.xl },
    quickAction: { flex: 1, alignItems: "center", gap: spacing.xs, paddingVertical: spacing.sm },
    quickActionIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    quickActionLabel: { fontFamily: fontFamily.medium, fontSize: 11.5, color: colors.secondaryForeground },
    kpiRow: { flexDirection: "row", gap: spacing.md, marginBottom: spacing.xl },
    kpiTile: { flex: 1, backgroundColor: colors.muted, borderRadius: radius.lg, padding: spacing.md },
    kpiLabel: { fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground, marginBottom: spacing.xs },
    kpiValue: { fontFamily: fontFamily.semibold, fontSize: 18, color: colors.foreground },
    section: { marginBottom: spacing.xxl },
    sectionTitle: { fontFamily: fontFamily.semibold, fontSize: 15, marginBottom: spacing.md, color: colors.foreground },
    insightCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      marginBottom: spacing.sm,
      borderLeftWidth: 3,
      paddingVertical: spacing.md,
    },
    insightIconWrap: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
    insightText: { flex: 1, fontFamily: fontFamily.regular, fontSize: 13, color: colors.secondaryForeground, lineHeight: 18 },
    chartCard: {},
    chartCenter: { alignItems: "center", marginBottom: spacing.md },
    chartWrap: { marginLeft: -8 },
    axisText: { color: colors.mutedForeground, fontSize: 9 },
    legend: { gap: spacing.sm },
    legendRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
    legendLabel: { flex: 1, fontFamily: fontFamily.regular, fontSize: 13, color: colors.secondaryForeground },
    legendValue: { fontFamily: fontFamily.semibold, fontSize: 13, color: colors.foreground },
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
    rowLabel: { flex: 1, fontFamily: fontFamily.regular, fontSize: 14, color: colors.foreground },
    rowRight: { alignItems: "flex-end" },
    rowValue: { fontFamily: fontFamily.semibold, fontSize: 14, color: colors.foreground },
    rowSubLabel: { fontFamily: fontFamily.regular, fontSize: 11, color: colors.mutedForeground, marginTop: 1 },
  });
}
