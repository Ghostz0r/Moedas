import { useCallback, useState } from "react";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents } from "../lib/format";
import type { BudgetStatus, Category } from "../api/types";
import type { MaisStackParamList } from "../navigation/MaisStackNavigator";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, radius, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";
import { StatusChip, type StatusTone } from "../components/ui/StatusChip";
import { IconBadge } from "../components/ui/IconBadge";

type Row = { category: Category; budget: BudgetStatus | null };

function budgetStatus(ratio: number): { label: string; tone: StatusTone } {
  if (ratio >= 1) return { label: "Excedido", tone: "danger" };
  if (ratio >= 0.8) return { label: "Perto do limite", tone: "warning" };
  return { label: "Dentro do limite", tone: "good" };
}

export function OrcamentosScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<MaisStackParamList, "Orcamentos">>();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [budgets, categories] = await Promise.all([
        apiFetch<BudgetStatus[]>("/api/v1/budgets"),
        apiFetch<Category[]>("/api/v1/categories"),
      ]);
      const budgetByCategory = new Map(budgets.map((b) => [b.categoryId, b]));
      const expenseCategories = categories.filter((c) => c.type === "expense");
      setRows(expenseCategories.map((category) => ({ category, budget: budgetByCategory.get(category.id) ?? null })));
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

  if (!rows && !error) {
    return (
      <View style={styles.container}>
        <SkeletonList rows={5} rowHeight={80} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title="Orçamentos" />
      {error && <Text style={styles.error}>{error}</Text>}
      <FlatList
        data={rows ?? []}
        keyExtractor={(r) => r.category.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="pie-chart-outline" text="Ainda não tem categorias de despesa." />}
        renderItem={({ item }) => {
          const budgetCents = item.budget?.budgetCents ?? 0;
          const spentCents = item.budget?.spentCents ?? 0;
          const ratio = budgetCents > 0 ? spentCents / budgetCents : 0;
          const status = item.budget ? budgetStatus(ratio) : null;
          return (
            <Pressable
              onPress={() => navigation.navigate("BudgetDetails", { categoryId: item.category.id, categoryName: item.category.name })}
            >
              <Card style={styles.card}>
                <View style={styles.cardTop}>
                  <IconBadge categoryName={item.category.name} kind="expense" size={36} />
                  <View style={styles.cardTopText}>
                    <Text style={styles.cardTitle}>{item.category.name}</Text>
                    <Text style={styles.cardAmount}>
                      {item.budget ? `${formatAmountCents(spentCents)} de ${formatAmountCents(budgetCents)}` : "Sem orçamento definido"}
                    </Text>
                  </View>
                  {status && <StatusChip label={status.label} tone={status.tone} />}
                </View>
                {item.budget && (
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${Math.min(1, ratio) * 100}%`, backgroundColor: ratio >= 1 ? colors.destructive : ratio >= 0.8 ? colors.warning : colors.primary },
                      ]}
                    />
                  </View>
                )}
              </Card>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
    error: { color: colors.destructive, fontSize: 13, fontFamily: fontFamily.regular },
    listContent: { gap: spacing.sm, paddingBottom: spacing.xxl },
    card: { gap: spacing.sm },
    cardTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
    cardTopText: { flex: 1 },
    cardTitle: { fontFamily: fontFamily.semibold, fontSize: 15, color: colors.foreground },
    cardAmount: { fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground, marginTop: 2 },
    progressTrack: { height: 6, borderRadius: radius.sm, backgroundColor: colors.muted, overflow: "hidden" },
    progressFill: { height: "100%", borderRadius: radius.sm },
  });
}
