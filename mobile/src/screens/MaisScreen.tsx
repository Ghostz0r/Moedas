import { Pressable, StyleSheet, Text, View } from "react-native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import type { MaisStackParamList } from "../navigation/MaisStackNavigator";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, radius, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { ScreenHeader } from "../components/ui/ScreenHeader";

const ITEMS: { label: string; screen: Exclude<keyof MaisStackParamList, "MaisMenu" | "BudgetDetails">; icon: keyof typeof Ionicons.glyphMap }[] = [
  { label: "Planeamento", screen: "Planeamento", icon: "pie-chart-outline" },
  { label: "Objetivos", screen: "Objetivos", icon: "flag-outline" },
  { label: "Dívidas", screen: "Dividas", icon: "people-outline" },
  { label: "Regras de categorização", screen: "RegrasCategorias", icon: "funnel-outline" },
  { label: "Membros", screen: "Membros", icon: "person-add-outline" },
  { label: "Receita esperada", screen: "ReceitaEsperada", icon: "cash-outline" },
];

export function MaisScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<MaisStackParamList>>();

  return (
    <View style={styles.container}>
      <ScreenHeader title="Mais" kicker="Planeamento" />
      <Card style={styles.card}>
        {ITEMS.map((item, i) => (
          <Pressable
            key={item.screen}
            style={[styles.row, i === ITEMS.length - 1 && styles.rowLast]}
            onPress={() => navigation.navigate(item.screen)}
          >
            <View style={styles.rowIconWrap}>
              <Ionicons name={item.icon} size={18} color={colors.primary} />
            </View>
            <Text style={styles.rowLabel}>{item.label}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
          </Pressable>
        ))}
      </Card>
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
    card: { padding: 0, borderRadius: radius.xl, overflow: "hidden" },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      paddingVertical: spacing.lg,
      paddingHorizontal: spacing.lg,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    rowLast: { borderBottomWidth: 0 },
    rowIconWrap: { width: 28, alignItems: "center" },
    rowLabel: { flex: 1, fontFamily: fontFamily.medium, fontSize: 15, color: colors.foreground },
  });
}
