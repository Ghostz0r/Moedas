import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../lib/ThemeContext";
import type { ThemeColors } from "../../theme";
import { radius, spacing } from "../../theme";

type Variant = "default" | "secondary" | "success" | "warning" | "destructive";

export function Badge({ children, variant = "default" }: { children: string; variant?: Variant }) {
  const { colors } = useTheme();
  const variantStyles = makeVariantStyles(colors);
  return (
    <View style={[styles.badge, variantStyles[variant].container]}>
      <Text style={[styles.text, variantStyles[variant].text]}>{children}</Text>
    </View>
  );
}

function makeVariantStyles(colors: ThemeColors): Record<Variant, { container: object; text: object }> {
  return {
    default: { container: { backgroundColor: colors.accent }, text: { color: colors.accentForeground } },
    secondary: { container: { backgroundColor: colors.secondary }, text: { color: colors.secondaryForeground } },
    success: { container: { backgroundColor: `${colors.success}22` }, text: { color: colors.success } },
    warning: { container: { backgroundColor: `${colors.warning}22` }, text: { color: colors.warning } },
    destructive: { container: { backgroundColor: `${colors.destructive}22` }, text: { color: colors.destructive } },
  };
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  text: { fontFamily: "Inter_500Medium", fontSize: 11 },
});
