import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents } from "../lib/format";
import type { Account } from "../api/types";
import { colors, spacing } from "../theme";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Chip } from "../components/ui/Chip";
import { FormModal } from "../components/ui/FormModal";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import { EmptyState } from "../components/ui/EmptyState";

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
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Contas" />
        <Button size="sm" onPress={() => setIsCreateOpen(true)}>
          + Nova
        </Button>
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
      <FlatList
        data={accounts ?? []}
        keyExtractor={(a) => a.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState text="Ainda não tem contas." />}
        renderItem={({ item }) => (
          <Card style={styles.row}>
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
          </Card>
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
    <FormModal
      visible={visible}
      title="Nova conta"
      onClose={onClose}
      onSubmit={handleSave}
      submitLabel="Criar"
      isSubmitting={isSaving}
      error={error}
    >
      <Input placeholder="Nome" value={name} onChangeText={setName} style={styles.modalInput} />
      <View style={styles.chipRow}>
        {ACCOUNT_TYPES.map((t) => (
          <Chip key={t} label={ACCOUNT_TYPE_LABELS[t]} selected={type === t} onPress={() => setType(t)} />
        ))}
      </View>
    </FormModal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  error: { color: colors.destructive, marginBottom: spacing.md, fontFamily: "Inter_400Regular" },
  listContent: { paddingBottom: spacing.xxl, gap: spacing.sm },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rowMain: { flex: 1 },
  rowLabel: { fontFamily: "Inter_500Medium", fontSize: 15, color: colors.foreground },
  rowSubRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: 2 },
  rowSubLabel: { fontFamily: "Inter_400Regular", fontSize: 12, color: colors.mutedForeground },
  deleteLink: { fontFamily: "Inter_500Medium", fontSize: 12, color: colors.destructive },
  rowValue: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: colors.foreground },
  modalInput: { marginBottom: spacing.md },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
});
