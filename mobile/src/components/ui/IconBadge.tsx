import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../lib/ThemeContext";
import { radius } from "../../theme";

// Keyword → icon, matched case-insensitively against a category name.
// Covers the seeded PT-PT categories (init_schema.sql) plus common
// variants a user might rename a category to; falls back to a generic
// icon by transaction kind rather than guessing wrong.
const KEYWORD_ICONS: { keywords: string[]; icon: keyof typeof Ionicons.glyphMap }[] = [
  { keywords: ["alimenta", "supermercado", "mercearia"], icon: "cart" },
  { keywords: ["habita", "renda", "casa", "condomínio"], icon: "home" },
  { keywords: ["transporte", "combustível", "carro", "gasolina"], icon: "car" },
  { keywords: ["saúde", "farmácia", "médic"], icon: "medkit" },
  { keywords: ["educa", "escola", "curso"], icon: "school" },
  { keywords: ["lazer", "restaurante", "café", "cinema", "viagem"], icon: "sparkles" },
  { keywords: ["compras", "roupa", "vestuário"], icon: "bag" },
  { keywords: ["subscri", "assinatura"], icon: "repeat" },
  { keywords: ["salário", "ordenado", "vencimento"], icon: "cash" },
  { keywords: ["rendimento", "receita"], icon: "trending-up" },
];

function resolveIcon(categoryName: string | null, kind: "income" | "expense"): keyof typeof Ionicons.glyphMap {
  const normalized = (categoryName ?? "").toLowerCase();
  for (const entry of KEYWORD_ICONS) {
    if (entry.keywords.some((k) => normalized.includes(k))) return entry.icon;
  }
  return kind === "income" ? "arrow-down-circle" : "ellipsis-horizontal-circle";
}

type Props = {
  categoryName: string | null;
  kind: "income" | "expense";
  size?: number;
};

// Category-tinted icon badge — the transaction/merchant visual used
// everywhere in place of real merchant logos (no logo-lookup API
// integrated, see CLAUDE.md's standing decision on that).
export function IconBadge({ categoryName, kind, size = 40 }: Props) {
  const { colors } = useTheme();
  const icon = resolveIcon(categoryName, kind);
  const tint = kind === "income" ? colors.success : colors.primary;

  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: `${tint}1f` }]}>
      <Ionicons name={icon} size={size * 0.5} color={tint} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: "center", justifyContent: "center", borderRadius: radius.lg },
});
