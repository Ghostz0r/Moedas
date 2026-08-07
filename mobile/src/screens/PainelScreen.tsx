import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents } from "../lib/format";
import type { DashboardSummary } from "../api/types";

export function PainelScreen() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setSummary(await apiFetch<DashboardSummary>("/api/v1/dashboard/summary"));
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

  if (!summary && !error) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
    >
      <Text style={styles.title}>Painel</Text>

      {error && <Text style={styles.error}>{error}</Text>}

      {summary && (
        <>
          <View style={styles.heroCard}>
            <Text style={styles.heroLabel}>Saldo total</Text>
            <Text style={styles.heroValue}>{formatAmountCents(summary.netWorthCents)}</Text>
          </View>

          <View style={styles.kpiRow}>
            <View style={styles.kpiTile}>
              <Text style={styles.kpiLabel}>Receitas (mês)</Text>
              <Text style={styles.kpiValue}>{formatAmountCents(summary.incomeCents)}</Text>
            </View>
            <View style={styles.kpiTile}>
              <Text style={styles.kpiLabel}>Despesas (mês)</Text>
              <Text style={styles.kpiValue}>{formatAmountCents(summary.expenseCents)}</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Top categorias</Text>
          <View style={styles.card}>
            {summary.topCategories.length ? (
              summary.topCategories.map((c) => (
                <View key={c.name} style={styles.row}>
                  <Text style={styles.rowLabel}>{c.name}</Text>
                  <Text style={styles.rowValue}>{formatAmountCents(c.amountCents)}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.emptyText}>Sem despesas este mês.</Text>
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  title: { fontSize: 24, fontWeight: "700", marginBottom: 16 },
  error: { color: "#dc2626", marginBottom: 12 },
  heroCard: { backgroundColor: "#2563eb", borderRadius: 16, padding: 20, marginBottom: 12 },
  heroLabel: { color: "#dbeafe", fontSize: 13, marginBottom: 4 },
  heroValue: { color: "#fff", fontSize: 32, fontWeight: "700" },
  kpiRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
  kpiTile: { flex: 1, backgroundColor: "#f3f4f6", borderRadius: 12, padding: 14 },
  kpiLabel: { fontSize: 12, color: "#6b7280", marginBottom: 4 },
  kpiValue: { fontSize: 18, fontWeight: "600", color: "#111827" },
  sectionTitle: { fontSize: 15, fontWeight: "600", marginBottom: 8, color: "#111827" },
  card: { backgroundColor: "#f9fafb", borderRadius: 12, padding: 4 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#e5e7eb",
  },
  rowLabel: { fontSize: 14, color: "#111827" },
  rowValue: { fontSize: 14, fontWeight: "600", color: "#111827" },
  emptyText: { padding: 12, color: "#6b7280", fontSize: 14 },
});
