import { Pressable, StyleSheet, Text } from "react-native";
import { useTheme } from "../../lib/ThemeContext";
import { radius, spacing } from "../../theme";

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      style={[
        styles.chip,
        { borderColor: colors.input, backgroundColor: colors.card },
        selected && { backgroundColor: colors.primary, borderColor: colors.primary },
      ]}
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
    >
      <Text style={[styles.text, { color: colors.secondaryForeground }, selected && { color: colors.primaryForeground }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderWidth: 1,
    borderRadius: radius.xxl,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  text: { fontFamily: "Inter_500Medium", fontSize: 13 },
});
