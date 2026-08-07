import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../../lib/ThemeContext";
import { radius, spacing } from "../../theme";

// Mirrors the web app's <Card> — surface color, rounded-xl, a soft
// low-opacity shadow (--elev-sm) rather than a hard border.
export function Card({ style, children }: { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const { colors, shadows } = useTheme();
  return <View style={[styles.card, { backgroundColor: colors.card }, shadows.sm, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    padding: spacing.lg,
  },
});
