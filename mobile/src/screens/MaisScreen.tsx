import { Pressable, StyleSheet, Text, View } from "react-native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import type { MaisStackParamList } from "../navigation/MaisStackNavigator";
import { colors, radius, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { ScreenHeader } from "../components/ui/ScreenHeader";

const ITEMS: { label: string; screen: Exclude<keyof MaisStackParamList, "MaisMenu" | "BudgetDetails"> }[] = [
  { label: "Orçamentos", screen: "Orcamentos" },
  { label: "Objetivos", screen: "Objetivos" },
  { label: "Dívidas", screen: "Dividas" },
  { label: "Regras de categorização", screen: "RegrasCategorias" },
  { label: "Membros", screen: "Membros" },
];

export function MaisScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MaisStackParamList>>();

  return (
    <View style={styles.container}>
      <ScreenHeader title="Mais" />
      <Card style={styles.card}>
        {ITEMS.map((item, i) => (
          <Pressable
            key={item.screen}
            style={[styles.row, i === ITEMS.length - 1 && styles.rowLast]}
            onPress={() => navigation.navigate(item.screen)}
          >
            <Text style={styles.rowLabel}>{item.label}</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
  card: { padding: 0, borderRadius: radius.xl, overflow: "hidden" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowLast: { borderBottomWidth: 0 },
  rowLabel: { fontFamily: "Inter_500Medium", fontSize: 15, color: colors.foreground },
  chevron: { fontSize: 18, color: colors.mutedForeground },
});
