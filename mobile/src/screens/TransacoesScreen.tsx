import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents, formatDate } from "../lib/format";
import type { Account, Category, Transaction, TransactionsPage } from "../api/types";
import { QuickAddTransactionSheet } from "../components/QuickAddTransactionSheet";
import { colors, spacing } from "../theme";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import { EmptyState } from "../components/ui/EmptyState";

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
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Transações" />
        <Button size="sm" onPress={() => setIsSheetOpen(true)} disabled={accounts.length === 0}>
          + Nova
        </Button>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}
      <Text style={styles.hint}>Mantenha premido para eliminar uma transação.</Text>

      <FlatList
        data={transactions ?? []}
        keyExtractor={(tx) => tx.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState text="Ainda não há transações." />}
        renderItem={({ item }) => (
          <Card style={styles.row}>
            <Pressable style={styles.rowPressable} onLongPress={() => confirmDelete(item)}>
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
          </Card>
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
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  error: { color: colors.destructive, marginBottom: spacing.sm, fontFamily: "Inter_400Regular" },
  hint: { fontFamily: "Inter_400Regular", fontSize: 11, color: colors.mutedForeground, marginBottom: spacing.sm },
  listContent: { paddingBottom: spacing.xxl, gap: spacing.sm },
  row: { paddingVertical: spacing.sm },
  rowPressable: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  rowMain: { flex: 1, minWidth: 0 },
  rowLabel: { fontFamily: "Inter_500Medium", fontSize: 15, color: colors.foreground },
  rowSubLabel: { fontFamily: "Inter_400Regular", fontSize: 12, color: colors.mutedForeground, marginTop: 2 },
  rowValue: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: colors.foreground },
  rowValuePositive: { color: colors.success },
});
