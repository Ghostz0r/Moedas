import { StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing } from "../../theme";

type Variant = "default" | "secondary" | "success" | "warning" | "destructive";

export function Badge({ children, variant = "default" }: { children: string; variant?: Variant }) {
  return (
    <View style={[styles.badge, variantStyles[variant].container]}>
      <Text style={[styles.text, variantStyles[variant].text]}>{children}</Text>
    </View>
  );
}

const variantStyles: Record<Variant, { container: object; text: object }> = {
  default: { container: { backgroundColor: colors.accent }, text: { color: colors.accentForeground } },
  secondary: { container: { backgroundColor: colors.secondary }, text: { color: colors.secondaryForeground } },
  success: { container: { backgroundColor: "#dcfce7" }, text: { color: colors.success } },
  warning: { container: { backgroundColor: "#fef3c7" }, text: { color: colors.warning } },
  destructive: { container: { backgroundColor: "#fee2e2" }, text: { color: colors.destructive } },
};

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  text: { fontFamily: "Inter_500Medium", fontSize: 11 },
});
