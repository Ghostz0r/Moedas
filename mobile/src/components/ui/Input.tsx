import { StyleSheet, TextInput, type TextInputProps } from "react-native";
import { useTheme } from "../../lib/ThemeContext";
import { radius, spacing } from "../../theme";

export function Input(props: TextInputProps) {
  const { colors } = useTheme();
  return (
    <TextInput
      placeholderTextColor={colors.mutedForeground}
      {...props}
      style={[
        styles.input,
        { borderColor: colors.input, color: colors.foreground, backgroundColor: colors.card },
        props.style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
});
