import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../lib/ThemeContext";
import { fontFamily, radius, spacing } from "../../theme";

export type StatusTone = "good" | "warning" | "danger" | "neutral";

const TONE_ALPHA = {
  good: { bg: "22", fg: "success" },
  warning: { bg: "22", fg: "warning" },
  danger: { bg: "22", fg: "destructive" },
  neutral: { bg: "", fg: "mutedForeground" },
} as const;

// Small colored pill for budget/status states (on-track/near-limit/over,
// connection status, etc.) — green/orange/red + a neutral fallback.
export function StatusChip({ label, tone }: { label: string; tone: StatusTone }) {
  const { colors } = useTheme();
  const toneColor = colors[TONE_ALPHA[tone].fg as keyof typeof colors];
  const bg = tone === "neutral" ? colors.muted : `${toneColor}${TONE_ALPHA[tone].bg}`;

  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Text style={[styles.label, { color: toneColor }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { alignSelf: "flex-start", borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  label: { fontFamily: fontFamily.semibold, fontSize: 11 },
});
