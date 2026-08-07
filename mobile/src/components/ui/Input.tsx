import { StyleSheet, TextInput, type TextInputProps } from "react-native";
import { colors, radius, spacing } from "../../theme";

export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.mutedForeground} {...props} style={[styles.input, props.style]} />;
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: colors.foreground,
    backgroundColor: colors.card,
  },
});
