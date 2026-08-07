import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import DraggableFlatList, { type RenderItemParams } from "react-native-draggable-flatlist";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents, formatDate } from "../lib/format";
import type { Account } from "../api/types";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, radius, spacing } from "../theme";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Chip } from "../components/ui/Chip";
import { FormModal } from "../components/ui/FormModal";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";
import { StatusChip, type StatusTone } from "../components/ui/StatusChip";

const ACCOUNT_TYPES = ["checking", "savings", "cash", "credit_card", "loan", "other"] as const;
const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  checking: "à ordem",
  savings: "poupança",
  cash: "dinheiro",
  credit_card: "cartão de crédito",
  loan: "empréstimo",
  other: "outra",
};

const CONNECTION_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  active: { label: "Ligado", tone: "good" },
  pending: { label: "Pendente", tone: "warning" },
  expired: { label: "Expirado", tone: "warning" },
  revoked: { label: "Revogado", tone: "danger" },
};

function getAccountGradient(type: string, colors: ThemeColors): [string, string] {
  switch (type) {
    case "checking":
      return [colors.primary, colors.chart3];
    case "savings":
      return [colors.success, colors.vizSeries3];
    case "cash":
      return [colors.chart2, colors.chart1];
    case "credit_card":
      return [colors.warning, colors.vizSeries2];
    case "loan":
      return [colors.vizSeries2, colors.destructive];
    default:
      return [colors.mutedForeground, colors.secondaryForeground];
  }
}

export function ContasScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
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

  async function handleDragEnd(newOrder: Account[]) {
    setAccounts(newOrder);
    try {
      await apiFetch("/api/v1/accounts/reorder", {
        method: "PATCH",
        body: JSON.stringify({ orderedIds: newOrder.map((a) => a.id) }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
      load();
    }
  }

  if (!accounts && !error) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Contas" />
        <SkeletonList rows={4} rowHeight={92} />
      </View>
    );
  }

  const totalBalanceCents = (accounts ?? []).reduce((sum, a) => sum + a.balanceCents, 0);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Contas" />
        <Button size="sm" onPress={() => setIsCreateOpen(true)}>
          + Nova
        </Button>
      </View>
      {error && <Text style={styles.error}>{error}</Text>}

      {accounts && accounts.length > 1 && (
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Saldo total</Text>
          <Text style={styles.totalValue}>{formatAmountCents(totalBalanceCents)}</Text>
        </View>
      )}

      <DraggableFlatList
        data={accounts ?? []}
        keyExtractor={(a) => a.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
        onDragEnd={({ data }) => handleDragEnd(data)}
        ListEmptyComponent={<EmptyState icon="wallet-outline" text="Ainda não tem contas." ctaLabel="Adicionar conta" onCtaPress={() => setIsCreateOpen(true)} />}
        renderItem={({ item, drag, isActive }: RenderItemParams<Account>) => {
          const [colorA, colorB] = getAccountGradient(item.type, colors);
          const connectionStatus = item.bankConnectionStatus ? CONNECTION_STATUS[item.bankConnectionStatus] : null;
          return (
            <Pressable
              onLongPress={() => {
                if ((accounts?.length ?? 0) > 1) {
                  Haptics.selectionAsync();
                  drag();
                }
              }}
              disabled={isActive}
              style={[styles.cardWrap, isActive && styles.cardActive]}
            >
              <LinearGradient colors={[colorA, colorB]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.cardTopText}>
                    <Text style={styles.cardName}>{item.name}</Text>
                    <Text style={styles.cardType}>{ACCOUNT_TYPE_LABELS[item.type] ?? item.type}</Text>
                  </View>
                  {item.source === "manual" && (
                    <Pressable onPress={() => handleDelete(item.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Eliminar conta">
                      <Ionicons name="trash-outline" size={18} color="rgba(255,255,255,0.85)" />
                    </Pressable>
                  )}
                </View>
                <Text style={styles.cardBalance}>{formatAmountCents(item.balanceCents)}</Text>
                <View style={styles.cardFooter}>
                  {connectionStatus && <StatusChip label={connectionStatus.label} tone={connectionStatus.tone} />}
                  {item.lastSyncedAt && <Text style={styles.cardSync}>Sincronizado {formatDate(item.lastSyncedAt)}</Text>}
                </View>
              </LinearGradient>
            </Pressable>
          );
        }}
      />

      <CreateAccountModal visible={isCreateOpen} onClose={() => setIsCreateOpen(false)} onCreated={load} />
    </View>
  );
}

function CreateAccountModal({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: () => void }) {
  const styles = useThemedStyles(makeStyles);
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
    <FormModal visible={visible} title="Nova conta" onClose={onClose} onSubmit={handleSave} submitLabel="Criar" isSubmitting={isSaving} error={error}>
      <Input placeholder="Nome" value={name} onChangeText={setName} style={styles.modalInput} />
      <View style={styles.chipRow}>
        {ACCOUNT_TYPES.map((t) => (
          <Chip key={t} label={ACCOUNT_TYPE_LABELS[t]} selected={type === t} onPress={() => setType(t)} />
        ))}
      </View>
    </FormModal>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    error: { color: colors.destructive, marginBottom: spacing.md, fontFamily: fontFamily.regular },
    totalRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: colors.muted,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      marginBottom: spacing.md,
    },
    totalLabel: { fontFamily: fontFamily.medium, fontSize: 13, color: colors.mutedForeground },
    totalValue: { fontFamily: fontFamily.bold, fontSize: 17, color: colors.foreground },
    listContent: { paddingBottom: spacing.xxl, gap: spacing.md },
    cardWrap: { borderRadius: radius.xl },
    cardActive: { opacity: 0.9, transform: [{ scale: 1.02 }] },
    card: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
    cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    cardTopText: { flex: 1 },
    cardName: { fontFamily: fontFamily.semibold, fontSize: 15, color: "#fff" },
    cardType: { fontFamily: fontFamily.regular, fontSize: 12, color: "rgba(255,255,255,0.8)", marginTop: 2, textTransform: "capitalize" },
    cardBalance: { fontFamily: fontFamily.bold, fontSize: 26, color: "#fff" },
    cardFooter: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
    cardSync: { fontFamily: fontFamily.regular, fontSize: 11, color: "rgba(255,255,255,0.75)" },
    modalInput: { marginBottom: spacing.md },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  });
}
