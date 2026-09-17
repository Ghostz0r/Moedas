import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { apiFetch } from "../lib/apiClient";
import type { Category, Me } from "../api/types";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { ScreenHeader } from "../components/ui/ScreenHeader";

const AUTO = "__auto__";

export function IncomeCategoryScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [selected, setSelected] = useState<string>(AUTO);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [me, cats] = await Promise.all([apiFetch<Me>("/api/v1/me"), apiFetch<Category[]>("/api/v1/categories")]);
      setSelected(me.incomeCategoryId ?? AUTO);
      setCategories(cats.filter((c) => c.type === "income"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function handleSelect(categoryId: string) {
    setIsSaving(categoryId);
    setError(null);
    try {
      await apiFetch("/api/v1/household/income-category", {
        method: "PATCH",
        body: JSON.stringify({ categoryId: categoryId === AUTO ? null : categoryId }),
      });
      setSelected(categoryId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsSaving(null);
    }
  }

  if (!categories) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const options = [{ id: AUTO, name: "Automático (categoria Salário)" }, ...categories];

  return (
    <View style={styles.container}>
      <ScreenHeader title="Receita esperada" kicker="Planeamento" />
      <Text style={styles.description}>
        Escolha qual categoria de receita o Planeamento deve usar para calcular a receita esperada, o valor por
        atribuir e a taxa de poupança.
      </Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <Card style={styles.card}>
        {options.map((opt, i) => (
          <Pressable
            key={opt.id}
            style={[styles.row, i === options.length - 1 && styles.rowLast]}
            onPress={() => handleSelect(opt.id)}
            disabled={isSaving !== null}
          >
            <Text style={styles.rowLabel}>{opt.name}</Text>
            {isSaving === opt.id ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              selected === opt.id && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
            )}
          </Pressable>
        ))}
      </Card>
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
    center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
    description: { fontFamily: fontFamily.regular, fontSize: 13, color: colors.mutedForeground, marginBottom: spacing.lg },
    error: { color: colors.destructive, fontFamily: fontFamily.regular, marginBottom: spacing.md },
    card: { padding: 0, overflow: "hidden" },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.md,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    rowLast: { borderBottomWidth: 0 },
    rowLabel: { flex: 1, fontFamily: fontFamily.medium, fontSize: 14, color: colors.foreground },
  });
}
