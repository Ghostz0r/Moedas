import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents } from "../lib/format";
import type { Goal } from "../api/types";
import { colors, radius, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { FormModal } from "../components/ui/FormModal";
import { Button } from "../components/ui/Button";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import { EmptyState } from "../components/ui/EmptyState";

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
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Objetivos" />
        <Button size="sm" onPress={() => setIsCreateOpen(true)}>
          + Novo
        </Button>
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
      <FlatList
        data={goals ?? []}
        keyExtractor={(g) => g.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState text="Ainda não tem objetivos." />}
        renderItem={({ item }) => {
          const ratio = item.targetAmountCents > 0 ? Math.min(1, item.currentAmountCents / item.targetAmountCents) : 0;
          const reached = item.currentAmountCents >= item.targetAmountCents;
          return (
            <Card style={styles.card}>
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
            </Card>
          );
        }}
      />

      <CreateGoalModal visible={isCreateOpen} onClose={() => setIsCreateOpen(false)} onCreated={load} />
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
    <FormModal visible={visible} title="Novo objetivo" onClose={onClose} onSubmit={handleSave} submitLabel="Criar" isSubmitting={isSaving} error={error}>
      <Input placeholder="Nome" value={name} onChangeText={setName} style={styles.input} />
      <Input placeholder="Valor alvo (0,00)" keyboardType="decimal-pad" value={targetAmount} onChangeText={setTargetAmount} style={styles.input} />
    </FormModal>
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
    <FormModal visible title={`Contribuir para ${goal.name}`} onClose={onClose} onSubmit={handleSave} isSubmitting={isSaving} error={error}>
      <Input placeholder="0,00" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} autoFocus style={styles.input} />
    </FormModal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  error: { color: colors.destructive, fontSize: 13, paddingHorizontal: spacing.lg, fontFamily: "Inter_400Regular" },
  listContent: { padding: spacing.lg, gap: spacing.sm },
  card: {},
  cardHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  cardTitle: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: colors.foreground },
  deleteLink: { color: colors.destructive, fontSize: 12, fontFamily: "Inter_400Regular" },
  cardAmount: { fontFamily: "Inter_400Regular", fontSize: 13, color: colors.mutedForeground, marginBottom: spacing.sm },
  progressTrack: { height: 6, borderRadius: radius.sm, backgroundColor: colors.muted, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: colors.primary, borderRadius: radius.sm },
  progressFillDone: { backgroundColor: colors.success },
  contributeButton: { alignSelf: "flex-start", marginTop: spacing.sm },
  contributeButtonText: { color: colors.primary, fontFamily: "Inter_600SemiBold", fontSize: 13 },
  input: { marginBottom: spacing.md },
});
