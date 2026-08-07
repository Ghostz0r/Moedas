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
import type { Category, CategoryRule } from "../api/types";

const MATCH_TYPES = ["contains", "starts_with", "equals"] as const;
const MATCH_TYPE_LABELS: Record<(typeof MATCH_TYPES)[number], string> = {
  contains: "contém",
  starts_with: "começa por",
  equals: "é igual a",
};

export function CategoryRulesScreen() {
  const [rules, setRules] = useState<CategoryRule[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [rulesList, categoriesList] = await Promise.all([
        apiFetch<CategoryRule[]>("/api/v1/category-rules"),
        apiFetch<Category[]>("/api/v1/categories"),
      ]);
      setRules(rulesList);
      setCategories(categoriesList);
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

  async function handleDelete(ruleId: string) {
    try {
      await apiFetch(`/api/v1/category-rules/${ruleId}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    }
  }

  if (!rules && !error) {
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
          <Text style={styles.addButtonText}>+ Nova regra</Text>
        </Pressable>
      </View>
      <FlatList
        data={rules ?? []}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
        ListEmptyComponent={<Text style={styles.emptyText}>Ainda não tem regras de categorização.</Text>}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.rowMain}>
              <Text style={styles.rowLabel}>{`"${item.pattern}"`}</Text>
              <Text style={styles.rowSubLabel}>
                {MATCH_TYPE_LABELS[item.matchType]} → {item.categoryName ?? "—"}
              </Text>
            </View>
            <Pressable onPress={() => handleDelete(item.id)}>
              <Text style={styles.deleteLink}>Eliminar</Text>
            </Pressable>
          </View>
        )}
      />

      <CreateRuleModal
        visible={isCreateOpen}
        categories={categories}
        onClose={() => setIsCreateOpen(false)}
        onCreated={load}
      />
    </View>
  );
}

function CreateRuleModal({
  visible,
  categories,
  onClose,
  onCreated,
}: {
  visible: boolean;
  categories: Category[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [pattern, setPattern] = useState("");
  const [matchType, setMatchType] = useState<(typeof MATCH_TYPES)[number]>("contains");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave() {
    const chosenCategoryId = categoryId ?? categories[0]?.id;
    if (!pattern.trim() || !chosenCategoryId) {
      setError("Preencha o padrão e a categoria.");
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await apiFetch("/api/v1/category-rules", {
        method: "POST",
        body: JSON.stringify({ pattern, matchType, categoryId: chosenCategoryId }),
      });
      setPattern("");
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
          <Text style={styles.modalTitle}>Nova regra</Text>
          <TextInput style={styles.input} placeholder="Padrão (ex: CONTINENTE)" value={pattern} onChangeText={setPattern} autoCapitalize="characters" />
          <View style={styles.chipRow}>
            {MATCH_TYPES.map((t) => (
              <Pressable key={t} style={[styles.chip, matchType === t && styles.chipSelected]} onPress={() => setMatchType(t)}>
                <Text style={[styles.chipText, matchType === t && styles.chipTextSelected]}>{MATCH_TYPE_LABELS[t]}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.chipRow}>
            {categories.map((c) => (
              <Pressable
                key={c.id}
                style={[styles.chip, (categoryId ?? categories[0]?.id) === c.id && styles.chipSelected]}
                onPress={() => setCategoryId(c.id)}
              >
                <Text style={[styles.chipText, (categoryId ?? categories[0]?.id) === c.id && styles.chipTextSelected]}>
                  {c.name}
                </Text>
              </Pressable>
            ))}
          </View>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  header: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", padding: 16, paddingBottom: 0 },
  error: { color: "#dc2626", fontSize: 13, flex: 1 },
  addButton: { backgroundColor: "#2563eb", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  addButtonText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  listContent: { padding: 16 },
  emptyText: { textAlign: "center", color: "#6b7280", paddingVertical: 24 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#e5e7eb",
    gap: 8,
  },
  rowMain: { flex: 1 },
  rowLabel: { fontSize: 14, fontWeight: "500", color: "#111827" },
  rowSubLabel: { fontSize: 12, color: "#6b7280", marginTop: 2 },
  deleteLink: { fontSize: 12, color: "#dc2626" },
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
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  chip: { borderWidth: 1, borderColor: "#d1d5db", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  chipSelected: { backgroundColor: "#2563eb", borderColor: "#2563eb" },
  chipText: { fontSize: 13, color: "#374151" },
  chipTextSelected: { color: "#fff", fontWeight: "600" },
  modalActions: { flexDirection: "row", gap: 8, justifyContent: "flex-end" },
  cancelButton: { paddingVertical: 10, paddingHorizontal: 12 },
  cancelButtonText: { color: "#6b7280", fontWeight: "600", fontSize: 13 },
  saveButton: { backgroundColor: "#2563eb", borderRadius: 8, paddingVertical: 10, paddingHorizontal: 16 },
  saveButtonText: { color: "#fff", fontWeight: "600", fontSize: 13 },
});
