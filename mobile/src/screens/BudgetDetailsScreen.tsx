import { useCallback, useState } from "react";
import { useFocusEffect, useRoute, type RouteProp } from "@react-navigation/native";
import { ActivityIndicator, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents, formatDate } from "../lib/format";
import type { BudgetStatus, Transaction, TransactionsPage } from "../api/types";
import type { MaisStackParamList } from "../navigation/MaisStackNavigator";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, radius, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { FormModal } from "../components/ui/FormModal";
import { StatusChip, type StatusTone } from "../components/ui/StatusChip";
import { EmptyState } from "../components/ui/EmptyState";

const HISTORY_MONTHS = 6;
const MONTH_LABELS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function monthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}

function lastNMonths(n: number): { key: string; label: string; year: number; monthIndex: number }[] {
  const now = new Date();
  const months = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: monthKey(d.getFullYear(), d.getMonth()), label: MONTH_LABELS[d.getMonth()], year: d.getFullYear(), monthIndex: d.getMonth() });
  }
  return months;
}

function budgetStatus(ratio: number): { label: string; tone: StatusTone } {
  if (ratio >= 1) return { label: "Excedido", tone: "danger" };
  if (ratio >= 0.8) return { label: "Perto do limite", tone: "warning" };
  return { label: "Dentro do limite", tone: "good" };
}

export function BudgetDetailsScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const route = useRoute<RouteProp<MaisStackParamList, "BudgetDetails">>();
  const { categoryId, categoryName } = route.params;

  const [history, setHistory] = useState<{ key: string; label: string; budgetCents: number; spentCents: number; rollover: boolean }[] | null>(null);
  const [transactions, setTransactions] = useState<Transaction[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isTogglingRollover, setIsTogglingRollover] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const months = lastNMonths(HISTORY_MONTHS);
      const budgetsByMonth = await Promise.all(months.map((m) => apiFetch<BudgetStatus[]>(`/api/v1/budgets?month=${m.key}`)));
      const historyRows = months.map((m, i) => {
        const match = budgetsByMonth[i].find((b) => b.categoryId === categoryId);
        return {
          key: m.key,
          label: m.label,
          budgetCents: match?.budgetCents ?? 0,
          spentCents: match?.spentCents ?? 0,
          rollover: match?.rollover ?? false,
        };
      });
      setHistory(historyRows);

      const current = months[months.length - 1];
      const lastDay = new Date(current.year, current.monthIndex + 1, 0).getDate();
      const from = `${current.key}-01`;
      const to = `${current.key}-${String(lastDay).padStart(2, "0")}`;
      const txPage = await apiFetch<TransactionsPage>(
        `/api/v1/transactions?categoryId=${categoryId}&from=${from}&to=${to}&pageSize=50&sort=date&dir=desc`,
      );
      setTransactions(txPage.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    }
  }, [categoryId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!history || !transactions) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const current = history[history.length - 1];
  const ratio = current.budgetCents > 0 ? current.spentCents / current.budgetCents : 0;
  const status = current.budgetCents > 0 ? budgetStatus(ratio) : null;

  const now = new Date();
  const dayOfMonth = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const remainingDays = daysInMonth - dayOfMonth;
  const forecastCents = dayOfMonth > 0 ? (current.spentCents / dayOfMonth) * daysInMonth : current.spentCents;

  async function handleRolloverChange(value: boolean) {
    setIsTogglingRollover(true);
    try {
      await apiFetch("/api/v1/budgets/rollover", {
        method: "PATCH",
        body: JSON.stringify({ categoryId, month: `${current.key}-01`, rollover: value }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsTogglingRollover(false);
      load();
    }
  }

  const pastMonths = history.slice(0, -1).filter((m) => m.spentCents > 0 || m.budgetCents > 0);
  const averageSpentCents = pastMonths.length > 0 ? pastMonths.reduce((sum, m) => sum + m.spentCents, 0) / pastMonths.length : current.spentCents;

  const maxHistoryValue = Math.max(...history.map((m) => Math.max(m.spentCents, m.budgetCents)), 1);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {error && <Text style={styles.error}>{error}</Text>}

      <Card style={styles.heroCard}>
        <View style={styles.heroTop}>
          <Text style={styles.heroLabel}>Este mês</Text>
          {status && <StatusChip label={status.label} tone={status.tone} />}
        </View>
        <Text style={styles.heroAmount}>{formatAmountCents(current.spentCents)}</Text>
        <Text style={styles.heroSub}>
          {current.budgetCents > 0
            ? `de ${formatAmountCents(current.budgetCents)} · restam ${formatAmountCents(Math.max(0, current.budgetCents - current.spentCents))}`
            : "Sem orçamento definido"}
        </Text>
        {current.budgetCents > 0 && (
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.min(1, ratio) * 100}%`, backgroundColor: ratio >= 1 ? colors.destructive : ratio >= 0.8 ? colors.warning : colors.primary },
              ]}
            />
          </View>
        )}
        {current.budgetCents > 0 && (
          <View style={styles.rolloverRow}>
            <Text style={styles.rolloverLabel}>Transportar saldo não gasto para o mês seguinte</Text>
            <Switch
              value={current.rollover}
              onValueChange={handleRolloverChange}
              disabled={isTogglingRollover}
              trackColor={{ true: colors.primary, false: colors.muted }}
            />
          </View>
        )}
        <Button size="sm" variant="outline" onPress={() => setIsEditOpen(true)} style={styles.editButton}>
          {current.budgetCents > 0 ? "Editar orçamento" : "Definir orçamento"}
        </Button>
      </Card>

      <View style={styles.statsRow}>
        <View style={styles.statTile}>
          <Text style={styles.statLabel}>Previsão fim do mês</Text>
          <Text style={styles.statValue}>{formatAmountCents(forecastCents)}</Text>
        </View>
        <View style={styles.statTile}>
          <Text style={styles.statLabel}>Dias restantes</Text>
          <Text style={styles.statValue}>{remainingDays}</Text>
        </View>
        <View style={styles.statTile}>
          <Text style={styles.statLabel}>Média mensal</Text>
          <Text style={styles.statValue}>{formatAmountCents(averageSpentCents)}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Histórico mensal</Text>
        <Card style={styles.historyCard}>
          {history.map((m) => (
            <View key={m.key} style={styles.historyRow}>
              <Text style={styles.historyLabel}>{m.label}</Text>
              <View style={styles.historyBarTrack}>
                <View style={[styles.historyBarFill, { width: `${(m.spentCents / maxHistoryValue) * 100}%` }]} />
              </View>
              <Text style={styles.historyValue}>{formatAmountCents(m.spentCents)}</Text>
            </View>
          ))}
        </Card>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Transações este mês</Text>
        {transactions.length === 0 ? (
          <EmptyState text="Sem transações nesta categoria este mês." />
        ) : (
          <Card style={styles.card}>
            {transactions.map((tx, i) => (
              <View key={tx.id} style={[styles.txRow, i === transactions.length - 1 && styles.rowLast]}>
                <View style={styles.txMain}>
                  <Text style={styles.txLabel} numberOfLines={1}>
                    {tx.description || "Sem descrição"}
                  </Text>
                  <Text style={styles.txSubLabel}>{formatDate(tx.date)}</Text>
                </View>
                <Text style={styles.txValue}>{formatAmountCents(tx.amountCents)}</Text>
              </View>
            ))}
          </Card>
        )}
      </View>

      <EditBudgetModal
        visible={isEditOpen}
        categoryId={categoryId}
        categoryName={categoryName}
        currentAmountCents={current.budgetCents}
        onClose={() => setIsEditOpen(false)}
        onSaved={load}
      />
    </ScrollView>
  );
}

function EditBudgetModal({
  visible,
  categoryId,
  categoryName,
  currentAmountCents,
  onClose,
  onSaved,
}: {
  visible: boolean;
  categoryId: string;
  categoryName: string;
  currentAmountCents: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [amount, setAmount] = useState(currentAmountCents > 0 ? (currentAmountCents / 100).toFixed(2).replace(".", ",") : "");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const styles = useThemedStyles(makeStyles);

  async function handleSave() {
    setError(null);
    setIsSaving(true);
    try {
      const month = new Date().toISOString().slice(0, 7);
      await apiFetch("/api/v1/budgets", { method: "POST", body: JSON.stringify({ categoryId, month, amount }) });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <FormModal visible={visible} title={categoryName} onClose={onClose} onSubmit={handleSave} isSubmitting={isSaving} error={error}>
      <Input placeholder="0,00" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} style={styles.input} autoFocus />
    </FormModal>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxl },
    error: { color: colors.destructive, marginBottom: spacing.md, fontFamily: fontFamily.regular },
    heroCard: { marginBottom: spacing.md },
    heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.xs },
    heroLabel: { fontFamily: fontFamily.regular, fontSize: 13, color: colors.mutedForeground },
    heroAmount: { fontFamily: fontFamily.bold, fontSize: 30, color: colors.foreground },
    heroSub: { fontFamily: fontFamily.regular, fontSize: 13, color: colors.mutedForeground, marginTop: 2, marginBottom: spacing.md },
    progressTrack: { height: 8, borderRadius: radius.sm, backgroundColor: colors.muted, overflow: "hidden", marginBottom: spacing.md },
    progressFill: { height: "100%", borderRadius: radius.sm },
    editButton: { alignSelf: "flex-start" },
    rolloverRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, marginBottom: spacing.md },
    rolloverLabel: { flex: 1, fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground },
    statsRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.xl },
    statTile: { flex: 1, backgroundColor: colors.muted, borderRadius: radius.lg, padding: spacing.md },
    statLabel: { fontFamily: fontFamily.regular, fontSize: 11, color: colors.mutedForeground, marginBottom: spacing.xs },
    statValue: { fontFamily: fontFamily.semibold, fontSize: 15, color: colors.foreground },
    section: { marginBottom: spacing.xl },
    sectionTitle: { fontFamily: fontFamily.semibold, fontSize: 13, color: colors.secondaryForeground, marginBottom: spacing.sm },
    historyCard: { gap: spacing.sm },
    historyRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
    historyLabel: { width: 32, fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground },
    historyBarTrack: { flex: 1, height: 8, borderRadius: radius.sm, backgroundColor: colors.muted, overflow: "hidden" },
    historyBarFill: { height: "100%", borderRadius: radius.sm, backgroundColor: colors.primary },
    historyValue: { width: 72, textAlign: "right", fontFamily: fontFamily.medium, fontSize: 12, color: colors.foreground },
    card: { padding: 0, overflow: "hidden" },
    txRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      gap: spacing.sm,
    },
    rowLast: { borderBottomWidth: 0 },
    txMain: { flex: 1, minWidth: 0 },
    txLabel: { fontFamily: fontFamily.medium, fontSize: 14, color: colors.foreground },
    txSubLabel: { fontFamily: fontFamily.regular, fontSize: 11, color: colors.mutedForeground, marginTop: 1 },
    txValue: { fontFamily: fontFamily.semibold, fontSize: 14, color: colors.foreground },
    input: { marginBottom: spacing.md },
  });
}
