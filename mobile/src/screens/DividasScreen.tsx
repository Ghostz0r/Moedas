import { useCallback, useState } from "react";
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents } from "../lib/format";
import { useAutoOpenCreate } from "../lib/useAutoOpenCreate";
import type { PersonalDebt } from "../api/types";
import type { MaisStackParamList } from "../navigation/MaisStackNavigator";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, radius, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Chip } from "../components/ui/Chip";
import { FormModal } from "../components/ui/FormModal";
import { Button } from "../components/ui/Button";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";
import { StatusChip } from "../components/ui/StatusChip";
import { SwipeableRow } from "../components/ui/SwipeableRow";

export function DividasScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const [debts, setDebts] = useState<PersonalDebt[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [payingDebt, setPayingDebt] = useState<PersonalDebt | null>(null);

  // Consumes the FAB's "Nova dívida" quick action — it navigates here with
  // openCreate:true instead of owning a global modal singleton.
  const navigation = useNavigation<NativeStackNavigationProp<MaisStackParamList, "Dividas">>();
  const route = useRoute<RouteProp<MaisStackParamList, "Dividas">>();
  useAutoOpenCreate(route.params?.openCreate, setIsCreateOpen, navigation);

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
      <View style={styles.container}>
        <ScreenHeader title="Dívidas" />
        <SkeletonList rows={3} rowHeight={100} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Dívidas" />
        <Button size="sm" onPress={() => setIsCreateOpen(true)}>
          + Nova
        </Button>
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
      <FlatList
        data={debts ?? []}
        keyExtractor={(d) => d.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="people-outline" text="Ainda não tem dívidas registadas." ctaLabel="Adicionar dívida" onCtaPress={() => setIsCreateOpen(true)} />}
        renderItem={({ item }) => {
          const settled = item.settledAt !== null;
          const ratio = item.principalCents > 0 ? 1 - item.balanceCents / item.principalCents : 0;
          return (
            <SwipeableRow actions={[{ key: "delete", label: "Eliminar", icon: "trash", color: colors.destructive, onPress: () => handleDelete(item.id) }]}>
              <Card style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderText}>
                    <Text style={styles.cardTitle}>{item.counterparty}</Text>
                    <Text style={styles.cardSubtitle}>{item.direction === "devemos" ? "Devemos" : "Devem-nos"}</Text>
                  </View>
                  {settled && <StatusChip label="Liquidada" tone="good" />}
                </View>
                <Text style={styles.cardAmount}>
                  {formatAmountCents(item.balanceCents)} de {formatAmountCents(item.principalCents)}
                </Text>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }]} />
                </View>
                {!settled && (
                  <Pressable style={styles.payButton} onPress={() => setPayingDebt(item)}>
                    <Text style={styles.payButtonText}>+ Registar pagamento</Text>
                  </Pressable>
                )}
              </Card>
            </SwipeableRow>
          );
        }}
      />

      <CreateDebtModal visible={isCreateOpen} onClose={() => setIsCreateOpen(false)} onCreated={load} />
      <PaymentModal debt={payingDebt} onClose={() => setPayingDebt(null)} onSaved={load} />
    </View>
  );
}

function CreateDebtModal({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: () => void }) {
  const styles = useThemedStyles(makeStyles);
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
    <FormModal visible={visible} title="Nova dívida" onClose={onClose} onSubmit={handleSave} submitLabel="Criar" isSubmitting={isSaving} error={error}>
      <Input placeholder="Quem" value={counterparty} onChangeText={setCounterparty} style={styles.input} />
      <View style={styles.chipRow}>
        <Chip label="Devemos" selected={direction === "devemos"} onPress={() => setDirection("devemos")} />
        <Chip label="Devem-nos" selected={direction === "devem_nos"} onPress={() => setDirection("devem_nos")} />
      </View>
      <Input placeholder="Valor (0,00)" keyboardType="decimal-pad" value={principal} onChangeText={setPrincipal} style={styles.input} />
    </FormModal>
  );
}

function PaymentModal({ debt, onClose, onSaved }: { debt: PersonalDebt | null; onClose: () => void; onSaved: () => void }) {
  const styles = useThemedStyles(makeStyles);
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
    <FormModal visible title={`Pagamento — ${debt.counterparty}`} onClose={onClose} onSubmit={handleSave} isSubmitting={isSaving} error={error}>
      <Input placeholder="0,00" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} autoFocus style={styles.input} />
    </FormModal>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    error: { color: colors.destructive, fontSize: 13, fontFamily: fontFamily.regular },
    listContent: { paddingTop: spacing.sm, paddingBottom: spacing.xxl, gap: spacing.sm },
    card: {},
    cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    cardHeaderText: { flex: 1 },
    cardTitle: { fontFamily: fontFamily.semibold, fontSize: 15, color: colors.foreground },
    cardSubtitle: { fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground, marginTop: 2 },
    cardAmount: { fontFamily: fontFamily.regular, fontSize: 13, color: colors.mutedForeground, marginBottom: spacing.sm, marginTop: spacing.sm },
    progressTrack: { height: 6, borderRadius: radius.sm, backgroundColor: colors.muted, overflow: "hidden" },
    progressFill: { height: "100%", backgroundColor: colors.primary, borderRadius: radius.sm },
    payButton: { alignSelf: "flex-start", marginTop: spacing.sm },
    payButtonText: { color: colors.primary, fontFamily: fontFamily.semibold, fontSize: 13 },
    chipRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
    input: { marginBottom: spacing.md },
  });
}
