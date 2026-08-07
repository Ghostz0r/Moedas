import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../lib/apiClient";
import type { Category, CategoryRule } from "../api/types";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Chip } from "../components/ui/Chip";
import { FormModal } from "../components/ui/FormModal";
import { Button } from "../components/ui/Button";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";
import { SwipeableRow } from "../components/ui/SwipeableRow";

const MATCH_TYPES = ["contains", "starts_with", "equals"] as const;
const MATCH_TYPE_LABELS: Record<(typeof MATCH_TYPES)[number], string> = {
  contains: "contém",
  starts_with: "começa por",
  equals: "é igual a",
};

export function CategoryRulesScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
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
      <View style={styles.container}>
        <ScreenHeader title="Regras de categorização" />
        <SkeletonList rows={5} rowHeight={56} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Regras de categorização" />
        <Button size="sm" onPress={() => setIsCreateOpen(true)}>
          + Nova
        </Button>
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
      <FlatList
        data={rules ?? []}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={<EmptyState icon="funnel-outline" text="Ainda não tem regras de categorização." ctaLabel="Criar regra" onCtaPress={() => setIsCreateOpen(true)} />}
        renderItem={({ item }) => (
          <SwipeableRow actions={[{ key: "delete", label: "Eliminar", icon: "trash", color: colors.destructive, onPress: () => handleDelete(item.id) }]}>
            <Card style={styles.row}>
              <View style={styles.rowMain}>
                <Text style={styles.rowLabel}>{`"${item.pattern}"`}</Text>
                <Text style={styles.rowSubLabel}>
                  {MATCH_TYPE_LABELS[item.matchType]} → {item.categoryName ?? "—"}
                </Text>
              </View>
            </Card>
          </SwipeableRow>
        )}
      />

      <CreateRuleModal visible={isCreateOpen} categories={categories} onClose={() => setIsCreateOpen(false)} onCreated={load} />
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
  const styles = useThemedStyles(makeStyles);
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
    <FormModal visible={visible} title="Nova regra" onClose={onClose} onSubmit={handleSave} submitLabel="Criar" isSubmitting={isSaving} error={error}>
      <Input placeholder="Padrão (ex: CONTINENTE)" value={pattern} onChangeText={setPattern} autoCapitalize="characters" style={styles.input} />
      <View style={styles.chipRow}>
        {MATCH_TYPES.map((t) => (
          <Chip key={t} label={MATCH_TYPE_LABELS[t]} selected={matchType === t} onPress={() => setMatchType(t)} />
        ))}
      </View>
      <View style={styles.chipRow}>
        {categories.map((c) => (
          <Chip key={c.id} label={c.name} selected={(categoryId ?? categories[0]?.id) === c.id} onPress={() => setCategoryId(c.id)} />
        ))}
      </View>
    </FormModal>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    error: { color: colors.destructive, fontSize: 13, fontFamily: fontFamily.regular },
    listContent: { paddingTop: spacing.sm, paddingBottom: spacing.xxl, gap: spacing.sm },
    row: { paddingVertical: spacing.sm },
    rowMain: { flex: 1 },
    rowLabel: { fontFamily: fontFamily.medium, fontSize: 14, color: colors.foreground },
    rowSubLabel: { fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground, marginTop: 2 },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.md },
    input: { marginBottom: spacing.md },
  });
}
