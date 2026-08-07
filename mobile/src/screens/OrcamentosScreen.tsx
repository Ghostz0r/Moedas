import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents } from "../lib/format";
import type { BudgetStatus, Category } from "../api/types";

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
        <ActivityIndicator />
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
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
        renderItem={({ item }) => {
          const budgetCents = item.budget?.budgetCents ?? 0;
          const spentCents = item.budget?.spentCents ?? 0;
          const ratio = budgetCents > 0 ? Math.min(1, spentCents / budgetCents) : 0;
          return (
            <Pressable style={styles.row} onPress={() => setEditing(item)}>
              <View style={styles.rowHeader}>
                <Text style={styles.rowLabel}>{item.category.name}</Text>
                <Text style={styles.rowValue}>
                  {item.budget ? `${formatAmountCents(spentCents)} / ${formatAmountCents(budgetCents)}` : "Definir"}
                </Text>
              </View>
              {item.budget && (
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${ratio * 100}%` },
                      ratio >= 1 && styles.progressFillOver,
                    ]}
                  />
                </View>
              )}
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
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>{row.category.name}</Text>
          <TextInput
            style={styles.input}
            placeholder="0,00"
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
            autoFocus
          />
          {error && <Text style={styles.error}>{error}</Text>}
          <View style={styles.modalActions}>
            {row.budget && (
              <Pressable style={styles.deleteButton} onPress={handleDelete} disabled={isSaving}>
                <Text style={styles.deleteButtonText}>Eliminar</Text>
              </Pressable>
            )}
            <Pressable style={styles.cancelButton} onPress={onClose} disabled={isSaving}>
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </Pressable>
            <Pressable style={styles.saveButton} onPress={handleSave} disabled={isSaving}>
              {isSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Guardar</Text>}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  error: { color: "#dc2626", padding: 16, fontSize: 13 },
  listContent: { padding: 16 },
  row: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#e5e7eb" },
  rowHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  rowLabel: { fontSize: 15, fontWeight: "500", color: "#111827" },
  rowValue: { fontSize: 13, color: "#6b7280" },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: "#e5e7eb", overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: "#2563eb", borderRadius: 3 },
  progressFillOver: { backgroundColor: "#dc2626" },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", alignItems: "center", justifyContent: "center", padding: 24 },
  modal: { backgroundColor: "#fff", borderRadius: 16, padding: 20, width: "100%" },
  modalTitle: { fontSize: 16, fontWeight: "700", marginBottom: 12 },
  input: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    marginBottom: 12,
  },
  modalActions: { flexDirection: "row", gap: 8, justifyContent: "flex-end" },
  deleteButton: { paddingVertical: 10, paddingHorizontal: 12, marginRight: "auto" },
  deleteButtonText: { color: "#dc2626", fontWeight: "600", fontSize: 13 },
  cancelButton: { paddingVertical: 10, paddingHorizontal: 12 },
  cancelButtonText: { color: "#6b7280", fontWeight: "600", fontSize: 13 },
  saveButton: { backgroundColor: "#2563eb", borderRadius: 8, paddingVertical: 10, paddingHorizontal: 16 },
  saveButtonText: { color: "#fff", fontWeight: "600", fontSize: 13 },
});
