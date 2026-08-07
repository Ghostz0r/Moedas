import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents } from "../lib/format";
import type { BudgetStatus, Category } from "../api/types";
import { colors, radius, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { FormModal } from "../components/ui/FormModal";
import { Button } from "../components/ui/Button";

type Row = { category: Category; budget: BudgetStatus | null };

export function OrcamentosScreen() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);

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
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {error && <Text style={styles.error}>{error}</Text>}
      <FlatList
        data={rows ?? []}
        keyExtractor={(r) => r.category.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
        renderItem={({ item }) => {
          const budgetCents = item.budget?.budgetCents ?? 0;
          const spentCents = item.budget?.spentCents ?? 0;
          const ratio = budgetCents > 0 ? Math.min(1, spentCents / budgetCents) : 0;
          const over = ratio >= 1;
          return (
            <Pressable onPress={() => setEditing(item)}>
              <Card style={styles.row}>
                <View style={styles.rowHeader}>
                  <Text style={styles.rowLabel}>{item.category.name}</Text>
                  <Text style={[styles.rowValue, over && styles.rowValueOver]}>
                    {item.budget ? `${formatAmountCents(spentCents)} / ${formatAmountCents(budgetCents)}` : "Definir"}
                  </Text>
                </View>
                {item.budget && (
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${ratio * 100}%` }, over && styles.progressFillOver]} />
                  </View>
                )}
              </Card>
            </Pressable>
          );
        }}
      />

      <SetBudgetModal row={editing} onClose={() => setEditing(null)} onSaved={load} />
    </View>
  );
}

function SetBudgetModal({ row, onClose, onSaved }: { row: Row | null; onClose: () => void; onSaved: () => void }) {
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (!row) return null;

  async function handleSave() {
    setError(null);
    setIsSaving(true);
    try {
      const month = new Date().toISOString().slice(0, 7) + "-01";
      await apiFetch("/api/v1/budgets", {
        method: "POST",
        body: JSON.stringify({ categoryId: row!.category.id, month, amount }),
      });
      setAmount("");
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!row!.budget) return;
    setIsSaving(true);
    try {
      await apiFetch(`/api/v1/budgets/${row!.budget.id}`, { method: "DELETE" });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <FormModal
      visible
      title={row.category.name}
      onClose={onClose}
      onSubmit={handleSave}
      isSubmitting={isSaving}
      error={error}
      extraAction={
        row.budget ? (
          <Button variant="ghost" size="sm" onPress={handleDelete} disabled={isSaving}>
            Eliminar
          </Button>
        ) : undefined
      }
    >
      <Input placeholder="0,00" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} autoFocus />
    </FormModal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  error: { color: colors.destructive, padding: spacing.lg, fontFamily: "Inter_400Regular" },
  listContent: { padding: spacing.lg, gap: spacing.sm },
  row: { paddingVertical: spacing.md },
  rowHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: spacing.sm },
  rowLabel: { fontFamily: "Inter_500Medium", fontSize: 15, color: colors.foreground },
  rowValue: { fontFamily: "Inter_400Regular", fontSize: 13, color: colors.mutedForeground },
  rowValueOver: { color: colors.destructive },
  progressTrack: { height: 6, borderRadius: radius.sm, backgroundColor: colors.muted, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: colors.primary, borderRadius: radius.sm },
  progressFillOver: { backgroundColor: colors.destructive },
});
