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
import type { PersonalDebt } from "../api/types";

export function DividasScreen() {
  const [debts, setDebts] = useState<PersonalDebt[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [payingDebt, setPayingDebt] = useState<PersonalDebt | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setDebts(await apiFetch<PersonalDebt[]>("/api/v1/debts"));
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

  async function handleDelete(debtId: string) {
    try {
      await apiFetch(`/api/v1/debts/${debtId}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    }
  }

  if (!debts && !error) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {error && <Text style={styles.error}>{error}</Text>}
        <Pressable style={styles.addButton} onPress={() => setIsCreateOpen(true)}>
          <Text style={styles.addButtonText}>+ Nova dívida</Text>
        </Pressable>
      </View>
      <FlatList
        data={debts ?? []}
        keyExtractor={(d) => d.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
        ListEmptyComponent={<Text style={styles.emptyText}>Ainda não tem dívidas registadas.</Text>}
        renderItem={({ item }) => {
          const settled = item.settledAt !== null;
          const ratio = item.principalCents > 0 ? 1 - item.balanceCents / item.principalCents : 0;
          return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View>
                  <Text style={styles.cardTitle}>{item.counterparty}</Text>
                  <Text style={styles.cardSubtitle}>{item.direction === "devemos" ? "Devemos" : "Devem-nos"}</Text>
                </View>
                <Pressable onPress={() => handleDelete(item.id)}>
                  <Text style={styles.deleteLink}>Eliminar</Text>
                </Pressable>
              </View>
              <Text style={styles.cardAmount}>
                {formatAmountCents(item.balanceCents)} de {formatAmountCents(item.principalCents)}
              </Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${Math.max(0, ratio) * 100}%` }]} />
              </View>
              {!settled && (
                <Pressable style={styles.payButton} onPress={() => setPayingDebt(item)}>
                  <Text style={styles.payButtonText}>+ Registar pagamento</Text>
                </Pressable>
              )}
            </View>
          );
        }}
      />

      <CreateDebtModal visible={isCreateOpen} onClose={() => setIsCreateOpen(false)} onCreated={load} />
      <PaymentModal debt={payingDebt} onClose={() => setPayingDebt(null)} onSaved={load} />
    </View>
  );
}

function CreateDebtModal({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: () => void }) {
  const [counterparty, setCounterparty] = useState("");
  const [direction, setDirection] = useState<"devemos" | "devem_nos">("devemos");
  const [principal, setPrincipal] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave() {
    setError(null);
    setIsSaving(true);
    try {
      await apiFetch("/api/v1/debts", { method: "POST", body: JSON.stringify({ counterparty, direction, principal }) });
      setCounterparty("");
      setPrincipal("");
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
          <Text style={styles.modalTitle}>Nova dívida</Text>
          <TextInput style={styles.input} placeholder="Quem" value={counterparty} onChangeText={setCounterparty} />
          <View style={styles.chipRow}>
            <Chip label="Devemos" selected={direction === "devemos"} onPress={() => setDirection("devemos")} />
            <Chip label="Devem-nos" selected={direction === "devem_nos"} onPress={() => setDirection("devem_nos")} />
          </View>
          <TextInput
            style={styles.input}
            placeholder="Valor (0,00)"
            keyboardType="decimal-pad"
            value={principal}
            onChangeText={setPrincipal}
          />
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

function PaymentModal({ debt, onClose, onSaved }: { debt: PersonalDebt | null; onClose: () => void; onSaved: () => void }) {
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (!debt) return null;

  async function handleSave() {
    setError(null);
    setIsSaving(true);
    try {
      await apiFetch(`/api/v1/debts/${debt!.id}/payments`, { method: "POST", body: JSON.stringify({ amount }) });
      setAmount("");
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
          <Text style={styles.modalTitle}>Pagamento — {debt.counterparty}</Text>
          <TextInput style={styles.input} placeholder="0,00" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} autoFocus />
          {error && <Text style={styles.error}>{error}</Text>}
          <View style={styles.modalActions}>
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

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.chip, selected && styles.chipSelected]} onPress={onPress}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  header: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", padding: 16, paddingBottom: 0 },
  error: { color: "#dc2626", fontSize: 13, flex: 1 },
  addButton: { backgroundColor: "#2563eb", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  addButtonText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  listContent: { padding: 16 },
  emptyText: { textAlign: "center", color: "#6b7280", paddingVertical: 24 },
  card: { backgroundColor: "#f9fafb", borderRadius: 12, padding: 14, marginBottom: 12 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  cardTitle: { fontSize: 15, fontWeight: "600", color: "#111827" },
  cardSubtitle: { fontSize: 12, color: "#6b7280", marginTop: 2 },
  deleteLink: { color: "#dc2626", fontSize: 12 },
  cardAmount: { fontSize: 13, color: "#6b7280", marginBottom: 8, marginTop: 8 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: "#e5e7eb", overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: "#2563eb", borderRadius: 3 },
  payButton: { alignSelf: "flex-start", marginTop: 10 },
  payButtonText: { color: "#2563eb", fontWeight: "600", fontSize: 13 },
  chipRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  chip: { borderWidth: 1, borderColor: "#d1d5db", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  chipSelected: { backgroundColor: "#2563eb", borderColor: "#2563eb" },
  chipText: { fontSize: 13, color: "#374151" },
  chipTextSelected: { color: "#fff", fontWeight: "600" },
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
  cancelButton: { paddingVertical: 10, paddingHorizontal: 12 },
  cancelButtonText: { color: "#6b7280", fontWeight: "600", fontSize: 13 },
  saveButton: { backgroundColor: "#2563eb", borderRadius: 8, paddingVertical: 10, paddingHorizontal: 16 },
  saveButtonText: { color: "#fff", fontWeight: "600", fontSize: 13 },
});
