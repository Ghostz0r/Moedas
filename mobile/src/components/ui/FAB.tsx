import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  interpolate,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../lib/ThemeContext";
import { fontFamily, radius, spacing } from "../../theme";

export type FABOption = {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
};

// Expandable floating action button — tap to reveal a stack of labeled
// action rows above it, tap the backdrop or the FAB again to collapse.
export function FAB({ options }: { options: FABOption[] }) {
  const { colors, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const progress = useSharedValue(0);

  function toggle() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const next = !open;
    setOpen(next);
    progress.value = withSpring(next ? 1 : 0, { damping: 16, stiffness: 220 });
  }

  function handleSelect(option: FABOption) {
    Haptics.selectionAsync();
    setOpen(false);
    progress.value = withTiming(0, { duration: 150 });
    option.onPress();
  }

  const rotateStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(progress.value, [0, 1], [0, 45])}deg` }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const bottomOffset = insets.bottom + 72; // clears the custom tab bar

  return (
    <>
      {open && (
        <Pressable style={StyleSheet.absoluteFill} onPress={toggle}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }, backdropStyle]} />
        </Pressable>
      )}

      <View style={[styles.container, { bottom: bottomOffset }]} pointerEvents="box-none">
        {open &&
          options.map((option, i) => (
            <FABOptionRow
              key={option.key}
              option={option}
              index={i}
              progress={progress}
              onPress={() => handleSelect(option)}
            />
          ))}

        <Pressable
          onPress={toggle}
          style={[styles.fab, { backgroundColor: colors.primary }, shadows.md]}
          accessibilityRole="button"
          accessibilityLabel={open ? "Fechar ações rápidas" : "Ações rápidas"}
        >
          <Animated.View style={rotateStyle}>
            <Ionicons name="add" size={28} color={colors.primaryForeground} />
          </Animated.View>
        </Pressable>
      </View>
    </>
  );
}

function FABOptionRow({
  option,
  index,
  progress,
  onPress,
}: {
  option: FABOption;
  index: number;
  progress: SharedValue<number>;
  onPress: () => void;
}) {
  const { colors, shadows } = useTheme();
  const rowStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [16, -(index + 1) * 56]) },
      { scale: interpolate(progress.value, [0, 1], [0.8, 1]) },
    ],
  }));

  return (
    <Animated.View style={[styles.optionRow, rowStyle]}>
      <View style={[styles.optionLabel, { backgroundColor: colors.card }, shadows.sm]}>
        <Text style={[styles.optionLabelText, { color: colors.foreground }]}>{option.label}</Text>
      </View>
      <Pressable
        onPress={onPress}
        style={[styles.optionButton, { backgroundColor: colors.card }, shadows.sm]}
        accessibilityRole="button"
        accessibilityLabel={option.label}
      >
        <Ionicons name={option.icon} size={18} color={colors.primary} />
      </Pressable>
    </Animated.View>
  );
}

const FAB_SIZE = 56;
const OPTION_SIZE = 44;

const styles = StyleSheet.create({
  container: { position: "absolute", right: spacing.lg, alignItems: "flex-end" },
  fab: { width: FAB_SIZE, height: FAB_SIZE, borderRadius: FAB_SIZE / 2, alignItems: "center", justifyContent: "center" },
  optionRow: { position: "absolute", right: 0, bottom: 0, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  optionLabel: { borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  optionLabelText: { fontFamily: fontFamily.medium, fontSize: 13 },
  optionButton: { width: OPTION_SIZE, height: OPTION_SIZE, borderRadius: OPTION_SIZE / 2, alignItems: "center", justifyContent: "center" },
});
