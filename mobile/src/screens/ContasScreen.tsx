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
import type { Account } from "../api/types";

const ACCOUNT_TYPES = ["checking", "savings", "cash", "credit_card", "loan", "other"] as const;
const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  checking: "à ordem",
  savings: "poupança",
  cash: "dinheiro",
  credit_card: "cartão de crédito",
  loan: "empréstimo",
  other: "outra",
};

export function ContasScreen() {
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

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

  async function handleDelete(accountId: string) {
    try {
      await apiFetch(`/api/v1/accounts/${accountId}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    }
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
      <View style={styles.header}>
        <Text style={styles.title}>Contas</Text>
        <Pressable style={styles.addButton} onPress={() => setIsCreateOpen(true)}>
          <Text style={styles.addButtonText}>+ Nova</Text>
        </Pressable>
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
      <FlatList
        data={accounts ?? []}
        keyExtractor={(a) => a.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
        ListEmptyComponent={<Text style={styles.emptyText}>Ainda não tem contas.</Text>}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.rowMain}>
              <Text style={styles.rowLabel}>{item.name}</Text>
              <View style={styles.rowSubRow}>
                <Text style={styles.rowSubLabel}>{ACCOUNT_TYPE_LABELS[item.type] ?? item.type}</Text>
                {item.source === "manual" && (
                  <Pressable onPress={() => handleDelete(item.id)}>
                    <Text style={styles.deleteLink}>Eliminar</Text>
                  </Pressable>
                )}
              </View>
            </View>
            <Text style={styles.rowValue}>{formatAmountCents(item.balanceCents)}</Text>
          </View>
        )}
      />

      <CreateAccountModal visible={isCreateOpen} onClose={() => setIsCreateOpen(false)} onCreated={load} />
    </View>
  );
}

function CreateAccountModal({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState("");
  const [type, setType] = useState<(typeof ACCOUNT_TYPES)[number]>("checking");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave() {
    setError(null);
    setIsSaving(true);
    try {
      await apiFetch("/api/v1/accounts", { method: "POST", body: JSON.stringify({ name, type }) });
      setName("");
      setType("checking");
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>Nova conta</Text>
          <TextInput style={styles.input} placeholder="Nome" value={name} onChangeText={setName} />
          <View style={styles.chipRow}>
            {ACCOUNT_TYPES.map((t) => (
              <Pressable key={t} style={[styles.chip, type === t && styles.chipSelected]} onPress={() => setType(t)}>
                <Text style={[styles.chipText, type === t && styles.chipTextSelected]}>{ACCOUNT_TYPE_LABELS[t]}</Text>
              </Pressable>
            ))}
          </View>
          {error && <Text style={styles.error}>{error}</Text>}
          <View style={styles.modalActions}>
            <Pressable style={styles.cancelButton} onPress={onClose} disabled={isSaving}>
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </Pressable>
            <Pressable style={styles.saveButton} onPress={handleSave} disabled={isSaving}>
              {isSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Criar</Text>}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", padding: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  title: { fontSize: 24, fontWeight: "700" },
  addButton: { backgroundColor: "#2563eb", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  addButtonText: { color: "#fff", fontWeight: "600", fontSize: 13 },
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
  rowMain: { flex: 1 },
  rowLabel: { fontSize: 15, fontWeight: "500", color: "#111827" },
  rowSubRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 2 },
  rowSubLabel: { fontSize: 12, color: "#6b7280" },
  deleteLink: { fontSize: 12, color: "#dc2626" },
  rowValue: { fontSize: 15, fontWeight: "600", color: "#111827" },
  emptyText: { paddingVertical: 24, textAlign: "center", color: "#6b7280" },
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
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  chip: { borderWidth: 1, borderColor: "#d1d5db", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  chipSelected: { backgroundColor: "#2563eb", borderColor: "#2563eb" },
  chipText: { fontSize: 13, color: "#374151" },
  chipTextSelected: { color: "#fff", fontWeight: "600" },
  modalActions: { flexDirection: "row", gap: 8, justifyContent: "flex-end" },
  cancelButton: { paddingVertical: 10, paddingHorizontal: 12 },
  cancelButtonText: { color: "#6b7280", fontWeight: "600", fontSize: 13 },
  saveButton: { backgroundColor: "#2563eb", borderRadius: 8, paddingVertical: 10, paddingHorizontal: 16 },
  saveButtonText: { color: "#fff", fontWeight: "600", fontSize: 13 },
});
