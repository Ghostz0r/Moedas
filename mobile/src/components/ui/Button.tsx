import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../../lib/ThemeContext";
import type { ThemeColors } from "../../theme";
import { radius, spacing } from "../../theme";

type Variant = "primary" | "outline" | "ghost" | "destructive";
type Size = "default" | "sm";

// Mirrors the web app's shadcn <Button> variants — solid primary blue,
// outline (blue border/text), ghost (text-only), destructive (red).
export function Button({
  children,
  onPress,
  variant = "primary",
  size = "default",
  disabled = false,
  loading = false,
  style,
}: {
  children: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const variantStyles = makeVariantStyles(colors);
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={children}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        size === "sm" ? styles.sizeSm : styles.sizeDefault,
        variantStyles[variant].container,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === "primary" || variant === "destructive" ? colors.primaryForeground : colors.primary} size="small" />
      ) : (
        <Text style={[styles.text, size === "sm" && styles.textSm, variantStyles[variant].text]}>{children}</Text>
      )}
    </Pressable>
  );
}

function makeVariantStyles(colors: ThemeColors): Record<Variant, { container: object; text: object }> {
  return {
    primary: { container: { backgroundColor: colors.primary }, text: { color: colors.primaryForeground } },
    outline: { container: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.primary }, text: { color: colors.primary } },
    ghost: { container: { backgroundColor: "transparent" }, text: { color: colors.foreground } },
    destructive: { container: { backgroundColor: colors.destructive }, text: { color: colors.primaryForeground } },
  };
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  sizeDefault: { paddingVertical: spacing.md, paddingHorizontal: spacing.xl, minHeight: 44 },
  sizeSm: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, minHeight: 40 },
  text: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  textSm: { fontSize: 13 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.85 },
});
