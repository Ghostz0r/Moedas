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
import type { Goal } from "../api/types";

export function ObjetivosScreen() {
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [contributingGoal, setContributingGoal] = useState<Goal | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setGoals(await apiFetch<Goal[]>("/api/v1/goals"));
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

  async function handleDelete(goalId: string) {
    try {
      await apiFetch(`/api/v1/goals/${goalId}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    }
  }

  if (!goals && !error) {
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
          <Text style={styles.addButtonText}>+ Novo objetivo</Text>
        </Pressable>
      </View>
      <FlatList
        data={goals ?? []}
        keyExtractor={(g) => g.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
        ListEmptyComponent={<Text style={styles.emptyText}>Ainda não tem objetivos.</Text>}
        renderItem={({ item }) => {
          const ratio = item.targetAmountCents > 0 ? Math.min(1, item.currentAmountCents / item.targetAmountCents) : 0;
          const reached = item.currentAmountCents >= item.targetAmountCents;
          return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Pressable onPress={() => handleDelete(item.id)}>
                  <Text style={styles.deleteLink}>Eliminar</Text>
                </Pressable>
              </View>
              <Text style={styles.cardAmount}>
                {formatAmountCents(item.currentAmountCents)} / {formatAmountCents(item.targetAmountCents)}
              </Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${ratio * 100}%` }, reached && styles.progressFillDone]} />
              </View>
              {!reached && (
                <Pressable style={styles.contributeButton} onPress={() => setContributingGoal(item)}>
                  <Text style={styles.contributeButtonText}>+ Contribuir</Text>
                </Pressable>
              )}
            </View>
          );
        }}
      />

      <CreateGoalModal
        visible={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={load}
      />
      <ContributeModal goal={contributingGoal} onClose={() => setContributingGoal(null)} onSaved={load} />
    </View>
  );
}

function CreateGoalModal({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave() {
    setError(null);
    setIsSaving(true);
    try {
      await apiFetch("/api/v1/goals", { method: "POST", body: JSON.stringify({ name, targetAmount }) });
      setName("");
      setTargetAmount("");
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
          <Text style={styles.modalTitle}>Novo objetivo</Text>
          <TextInput style={styles.input} placeholder="Nome" value={name} onChangeText={setName} />
          <TextInput
            style={styles.input}
            placeholder="Valor alvo (0,00)"
            keyboardType="decimal-pad"
            value={targetAmount}
            onChangeText={setTargetAmount}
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

function ContributeModal({ goal, onClose, onSaved }: { goal: Goal | null; onClose: () => void; onSaved: () => void }) {
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (!goal) return null;

  async function handleSave() {
    setError(null);
    setIsSaving(true);
    try {
      await apiFetch(`/api/v1/goals/${goal!.id}/contributions`, { method: "POST", body: JSON.stringify({ amount }) });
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
          <Text style={styles.modalTitle}>Contribuir para {goal.name}</Text>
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
  deleteLink: { color: "#dc2626", fontSize: 12 },
  cardAmount: { fontSize: 13, color: "#6b7280", marginBottom: 8 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: "#e5e7eb", overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: "#2563eb", borderRadius: 3 },
  progressFillDone: { backgroundColor: "#16a34a" },
  contributeButton: { alignSelf: "flex-start", marginTop: 10 },
  contributeButtonText: { color: "#2563eb", fontWeight: "600", fontSize: 13 },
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
