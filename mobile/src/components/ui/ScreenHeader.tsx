import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../lib/ThemeContext";
import { spacing } from "../../theme";

// Mirrors the web app's page-title pattern (h6 kicker + h1 title, see
// globals.css's typography scale) — an optional small uppercase kicker
// above a bold title.
export function ScreenHeader({ title, kicker }: { title: string; kicker?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.container}>
      {kicker && <Text style={[styles.kicker, { color: colors.primary }]}>{kicker}</Text>}
      <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.lg },
  kicker: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    marginBottom: spacing.xs,
  },
  title: { fontFamily: "Inter_700Bold", fontSize: 24 },
});
