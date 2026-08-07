import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../lib/ThemeContext";
import { spacing } from "../../theme";
import { Button } from "./Button";

type Props = {
  text: string;
  icon?: keyof typeof Ionicons.glyphMap;
  ctaLabel?: string;
  onCtaPress?: () => void;
};

export function EmptyState({ text, icon, ctaLabel, onCtaPress }: Props) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      {icon && (
        <View style={[styles.iconWrap, { backgroundColor: colors.muted }]}>
          <Ionicons name={icon} size={26} color={colors.mutedForeground} />
        </View>
      )}
      <Text style={[styles.text, { color: colors.mutedForeground }]}>{text}</Text>
      {ctaLabel && onCtaPress && (
        <Button size="sm" variant="outline" onPress={onCtaPress} style={styles.cta}>
          {ctaLabel}
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: spacing.xxl, alignItems: "center" },
  iconWrap: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", marginBottom: spacing.md },
  text: { fontFamily: "Inter_400Regular", fontSize: 14, textAlign: "center", paddingHorizontal: spacing.xl },
  cta: { marginTop: spacing.lg },
});
