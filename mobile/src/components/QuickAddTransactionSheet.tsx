import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiFetch } from "../lib/apiClient";
import type { Account, Category } from "../api/types";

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
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <KeyboardAvoidingView
          style={styles.sheet}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>Nova transação</Text>

            <Text style={styles.label}>Tipo</Text>
            <View style={styles.chipRow}>
              <Chip label="Despesa" selected={kind === "expense"} onPress={() => setKind("expense")} />
              <Chip label="Receita" selected={kind === "income"} onPress={() => setKind("income")} />
            </View>

            <Text style={styles.label}>Conta</Text>
            <View style={styles.chipRow}>
              {accounts.map((a) => (
                <Chip
                  key={a.id}
                  label={a.name}
                  selected={(accountId ?? accounts[0]?.id) === a.id}
                  onPress={() => setAccountId(a.id)}
                />
              ))}
            </View>

            <Text style={styles.label}>Categoria (opcional)</Text>
            <View style={styles.chipRow}>
              {visibleCategories.map((c) => (
                <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
              ))}
            </View>

            <Text style={styles.label}>Valor</Text>
            <TextInput
              style={styles.input}
              placeholder="0,00"
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
            />

            <Text style={styles.label}>Descrição (opcional)</Text>
            <TextInput style={styles.input} placeholder="Descrição" value={description} onChangeText={setDescription} />

            {error && <Text style={styles.error}>{error}</Text>}

            <View style={styles.actions}>
              <Pressable style={styles.cancelButton} onPress={onClose}>
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
                onPress={handleSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.submitButtonText}>Registar</Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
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
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  sheet: { backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "85%" },
  content: { padding: 20, paddingBottom: 32 },
  title: { fontSize: 18, fontWeight: "700", marginBottom: 16 },
  label: { fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6, marginTop: 12 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipSelected: { backgroundColor: "#2563eb", borderColor: "#2563eb" },
  chipText: { fontSize: 13, color: "#374151" },
  chipTextSelected: { color: "#fff", fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  error: { color: "#dc2626", marginTop: 12, fontSize: 13 },
  actions: { flexDirection: "row", gap: 12, marginTop: 20 },
  cancelButton: { flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: "#d1d5db" },
  cancelButtonText: { color: "#374151", fontWeight: "600" },
  submitButton: { flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: 8, backgroundColor: "#2563eb" },
  submitButtonDisabled: { opacity: 0.6 },
  submitButtonText: { color: "#fff", fontWeight: "600" },
});
