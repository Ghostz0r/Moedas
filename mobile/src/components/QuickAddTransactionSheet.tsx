import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../lib/apiClient";
import type { Account, Category } from "../api/types";
import { useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, spacing } from "../theme";
import { Input } from "./ui/Input";
import { Chip } from "./ui/Chip";
import { FormModal } from "./ui/FormModal";

type Props = {
  visible: boolean;
  accounts: Account[];
  categories: Category[];
  onClose: () => void;
  onCreated: () => void;
};

// Server (parseAmountToCents, src/lib/format.ts on the API side) owns amount
// parsing/validation — this just passes the raw "0,00"-style string through
// and surfaces whatever PT-PT error message the API returns.
export function QuickAddTransactionSheet({ visible, accounts, categories, onClose, onCreated }: Props) {
  const styles = useThemedStyles(makeStyles);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const expenseCategories = categories.filter((c) => c.type === "expense");
  const incomeCategories = categories.filter((c) => c.type === "income");
  const visibleCategories = kind === "expense" ? expenseCategories : incomeCategories;

  function reset() {
    setAccountId(null);
    setCategoryId(null);
    setKind("expense");
    setAmount("");
    setDescription("");
    setError(null);
  }

  async function handleSubmit() {
    const chosenAccountId = accountId ?? accounts[0]?.id;
    if (!chosenAccountId || !amount) {
      setError("Preencha conta e valor.");
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      await apiFetch("/api/v1/transactions", {
        method: "POST",
        body: JSON.stringify({
          accountId: chosenAccountId,
          categoryId,
          date: new Date().toISOString().slice(0, 10),
          kind,
          amount,
          description: description || null,
        }),
      });
      reset();
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <FormModal
      visible={visible}
      title="Nova transação"
      onClose={onClose}
      onSubmit={handleSubmit}
      submitLabel="Registar"
      isSubmitting={isSubmitting}
      error={error}
    >
      <Text style={styles.label}>Tipo</Text>
      <View style={styles.chipRow}>
        <Chip label="Despesa" selected={kind === "expense"} onPress={() => setKind("expense")} />
        <Chip label="Receita" selected={kind === "income"} onPress={() => setKind("income")} />
      </View>

      <Text style={styles.label}>Conta</Text>
      <View style={styles.chipRow}>
        {accounts.map((a) => (
          <Chip key={a.id} label={a.name} selected={(accountId ?? accounts[0]?.id) === a.id} onPress={() => setAccountId(a.id)} />
        ))}
      </View>

      <Text style={styles.label}>Categoria (opcional)</Text>
      <View style={styles.chipRow}>
        {visibleCategories.map((c) => (
          <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
        ))}
      </View>

      <Text style={styles.label}>Valor</Text>
      <Input placeholder="0,00" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} style={styles.input} />

      <Text style={styles.label}>Descrição (opcional)</Text>
      <Input placeholder="Descrição" value={description} onChangeText={setDescription} style={styles.input} />
    </FormModal>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    label: { fontFamily: fontFamily.semibold, fontSize: 12, color: colors.mutedForeground, marginBottom: spacing.xs, marginTop: spacing.md },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
    input: { marginTop: 0 },
  });
}
