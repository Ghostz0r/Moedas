import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents, formatDate } from "../lib/format";
import type { Account, Category, Transaction, TransactionsPage } from "../api/types";
import { QuickAddTransactionSheet } from "../components/QuickAddTransactionSheet";

const PAGE_SIZE = 30;

export function TransacoesScreen() {
  const [transactions, setTransactions] = useState<Transaction[] | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [txPage, accountsList, categoriesList] = await Promise.all([
        apiFetch<TransactionsPage>(`/api/v1/transactions?pageSize=${PAGE_SIZE}`),
        apiFetch<Account[]>("/api/v1/accounts"),
        apiFetch<Category[]>("/api/v1/categories"),
      ]);
      setTransactions(txPage.items);
      setAccounts(accountsList);
      setCategories(categoriesList);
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

  function confirmDelete(tx: Transaction) {
    Alert.alert(
      "Eliminar transação",
      `Eliminar "${tx.description || tx.categoryName || "esta transação"}"? Esta ação não pode ser desfeita.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              await apiFetch(`/api/v1/transactions/${tx.id}`, { method: "DELETE" });
              load();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Ocorreu um erro.");
            }
          },
        },
      ],
    );
  }

  if (!transactions && !error) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Transações</Text>
        <Pressable
          style={styles.fab}
          onPress={() => setIsSheetOpen(true)}
          disabled={accounts.length === 0}
        >
          <Text style={styles.fabText}>+ Nova</Text>
        </Pressable>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}
      <Text style={styles.hint}>Mantenha premido para eliminar uma transação.</Text>

      <FlatList
        data={transactions ?? []}
        keyExtractor={(tx) => tx.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
        ListEmptyComponent={<Text style={styles.emptyText}>Ainda não há transações.</Text>}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onLongPress={() => confirmDelete(item)}>
            <View style={styles.rowMain}>
              <Text style={styles.rowLabel} numberOfLines={1}>
                {item.description || item.categoryName || "Sem descrição"}
              </Text>
              <Text style={styles.rowSubLabel} numberOfLines={1}>
                {formatDate(item.date)} · {item.accountName}
                {item.categoryName ? ` · ${item.categoryName}` : ""}
              </Text>
            </View>
            <Text style={[styles.rowValue, item.amountCents >= 0 && styles.rowValuePositive]}>
              {item.amountCents < 0 ? "" : "+"}
              {formatAmountCents(item.amountCents)}
            </Text>
          </Pressable>
        )}
      />

      <QuickAddTransactionSheet
        visible={isSheetOpen}
        accounts={accounts}
        categories={categories}
        onClose={() => setIsSheetOpen(false)}
        onCreated={() => {
          setIsSheetOpen(false);
          load();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", padding: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  title: { fontSize: 24, fontWeight: "700" },
  fab: { backgroundColor: "#2563eb", borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8 },
  fabText: { color: "#fff", fontWeight: "600", fontSize: 14 },
  error: { color: "#dc2626", marginBottom: 12 },
  hint: { fontSize: 11, color: "#9ca3af", marginBottom: 8 },
  listContent: { paddingBottom: 32 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#e5e7eb",
    gap: 8,
  },
  rowMain: { flex: 1, minWidth: 0 },
  rowLabel: { fontSize: 15, fontWeight: "500", color: "#111827" },
  rowSubLabel: { fontSize: 12, color: "#6b7280", marginTop: 2 },
  rowValue: { fontSize: 15, fontWeight: "600", color: "#111827" },
  rowValuePositive: { color: "#16a34a" },
  emptyText: { paddingVertical: 24, textAlign: "center", color: "#6b7280" },
});
