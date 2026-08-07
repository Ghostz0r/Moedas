import { Pressable, StyleSheet, Text, View } from "react-native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";
import type { MaisStackParamList } from "../navigation/MaisStackNavigator";

const ITEMS: { label: string; screen: keyof MaisStackParamList }[] = [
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
      <Text style={styles.title}>Mais</Text>
      <View style={styles.list}>
        {ITEMS.map((item) => (
          <Pressable
            key={item.screen}
            style={styles.row}
            onPress={() => navigation.navigate(item.screen)}
          >
            <Text style={styles.rowLabel}>{item.label}</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", padding: 16 },
  title: { fontSize: 24, fontWeight: "700", marginBottom: 16 },
  list: { backgroundColor: "#f9fafb", borderRadius: 12 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#e5e7eb",
  },
  rowLabel: { fontSize: 15, fontWeight: "500", color: "#111827" },
  chevron: { fontSize: 18, color: "#9ca3af" },
});
