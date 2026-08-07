import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents } from "../lib/format";
import type { Account } from "../api/types";

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  checking: "à ordem",
  savings: "poupança",
  cash: "dinheiro",
  credit_card: "cartão de crédito",
  other: "outra",
};

// Read-only in this phase — write/delete stay web-only until they get their
// own Route Handlers (see the api-mobile plan's Phase 2 scope).
export function ContasScreen() {
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setAccounts(await apiFetch<Account[]>("/api/v1/accounts"));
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

  if (!accounts && !error) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Contas</Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <FlatList
        data={accounts ?? []}
        keyExtractor={(a) => a.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
        ListEmptyComponent={<Text style={styles.emptyText}>Ainda não tem contas.</Text>}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View>
              <Text style={styles.rowLabel}>{item.name}</Text>
              <Text style={styles.rowSubLabel}>{ACCOUNT_TYPE_LABELS[item.type] ?? item.type}</Text>
            </View>
            <Text style={styles.rowValue}>{formatAmountCents(item.balanceCents)}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", padding: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  title: { fontSize: 24, fontWeight: "700", marginBottom: 16 },
  error: { color: "#dc2626", marginBottom: 12 },
  listContent: { paddingBottom: 32 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#e5e7eb",
  },
  rowLabel: { fontSize: 15, fontWeight: "500", color: "#111827" },
  rowSubLabel: { fontSize: 12, color: "#6b7280", marginTop: 2 },
  rowValue: { fontSize: 15, fontWeight: "600", color: "#111827" },
  emptyText: { paddingVertical: 24, textAlign: "center", color: "#6b7280" },
});
