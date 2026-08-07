import { useCallback, useState } from "react";
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents, formatDate } from "../lib/format";
import { useAutoOpenCreate } from "../lib/useAutoOpenCreate";
import type { Goal } from "../api/types";
import type { MaisStackParamList } from "../navigation/MaisStackNavigator";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { FormModal } from "../components/ui/FormModal";
import { Button } from "../components/ui/Button";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";
import { ProgressRing } from "../components/ui/ProgressRing";
import { CelebrationBurst } from "../components/ui/CelebrationBurst";

const CELEBRATED_KEY_PREFIX = "moedas.goalCelebrated.";

export function ObjetivosScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<MaisStackParamList, "Objetivos">>();
  const route = useRoute<RouteProp<MaisStackParamList, "Objetivos">>();

  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [contributingGoal, setContributingGoal] = useState<Goal | null>(null);
  const [celebratingGoalId, setCelebratingGoalId] = useState<string | null>(null);

  useAutoOpenCreate(route.params?.openCreate, setIsCreateOpen, navigation);

  const load = useCallback(async () => {
    setError(null);
    try {
      const result = await apiFetch<Goal[]>("/api/v1/goals");
      setGoals(result);

      for (const goal of result) {
        if (goal.currentAmountCents < goal.targetAmountCents || goal.targetAmountCents <= 0) continue;
        const key = `${CELEBRATED_KEY_PREFIX}${goal.id}`;
        const alreadyCelebrated = await AsyncStorage.getItem(key);
        if (!alreadyCelebrated) {
          await AsyncStorage.setItem(key, "1");
          setCelebratingGoalId(goal.id);
        }
      }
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
      <View style={styles.container}>
        <ScreenHeader title="Objetivos" />
        <SkeletonList rows={3} rowHeight={140} />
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
        ListEmptyComponent={<EmptyState icon="flag-outline" text="Ainda não tem objetivos." ctaLabel="Criar objetivo" onCtaPress={() => setIsCreateOpen(true)} />}
        renderItem={({ item }) => {
          const ratio = item.targetAmountCents > 0 ? item.currentAmountCents / item.targetAmountCents : 0;
          const reached = item.currentAmountCents >= item.targetAmountCents && item.targetAmountCents > 0;
          return (
            <Card style={styles.card}>
              {celebratingGoalId === item.id && <CelebrationBurst trigger />}
              <View style={styles.cardTop}>
                <ProgressRing progress={ratio} color={reached ? colors.success : colors.primary} label={`${Math.min(100, Math.round(ratio * 100))}%`} />
                <View style={styles.cardTopText}>
                  <Text style={styles.cardTitle}>{item.name}</Text>
                  <Text style={styles.cardAmount}>
                    {formatAmountCents(item.currentAmountCents)} de {formatAmountCents(item.targetAmountCents)}
                  </Text>
                  <Text style={styles.cardRemaining}>
                    {reached ? "Objetivo alcançado" : `Faltam ${formatAmountCents(Math.max(0, item.targetAmountCents - item.currentAmountCents))}`}
                  </Text>
                  {item.targetDate && <Text style={styles.cardDate}>Meta: {formatDate(item.targetDate)}</Text>}
                </View>
              </View>
              <View style={styles.cardActions}>
                {!reached && (
                  <Button size="sm" variant="outline" onPress={() => setContributingGoal(item)} style={styles.actionButton}>
                    Contribuir
                  </Button>
                )}
                <Pressable onPress={() => handleDelete(item.id)} style={styles.deleteButton} accessibilityRole="button" accessibilityLabel="Eliminar objetivo">
                  <Text style={styles.deleteLink}>Eliminar</Text>
                </Pressable>
              </View>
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
  const styles = useThemedStyles(makeStyles);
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
  const styles = useThemedStyles(makeStyles);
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

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    error: { color: colors.destructive, fontSize: 13, fontFamily: fontFamily.regular },
    listContent: { gap: spacing.md, paddingBottom: spacing.xxl },
    card: {},
    cardTop: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
    cardTopText: { flex: 1 },
    cardTitle: { fontFamily: fontFamily.semibold, fontSize: 16, color: colors.foreground },
    cardAmount: { fontFamily: fontFamily.regular, fontSize: 13, color: colors.mutedForeground, marginTop: 2 },
    cardRemaining: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.primary, marginTop: 4 },
    cardDate: { fontFamily: fontFamily.regular, fontSize: 11, color: colors.mutedForeground, marginTop: 2 },
    cardActions: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.md },
    actionButton: { flex: 1 },
    deleteButton: { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
    deleteLink: { color: colors.destructive, fontSize: 12, fontFamily: fontFamily.medium },
    input: { marginBottom: spacing.md },
  });
}
