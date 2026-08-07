import { useEffect } from "react";
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useTheme } from "../../lib/ThemeContext";
import { radius as radiusScale, spacing } from "../../theme";

type Props = {
  width?: DimensionValue;
  height?: DimensionValue;
  radius?: number;
  style?: StyleProp<ViewStyle>;
};

// Shimmering placeholder block — replaces full-screen ActivityIndicator
// spinners with a content-shaped loading state.
export function Skeleton({ width = "100%", height = 16, radius = radiusScale.sm, style }: Props) {
  const { colors } = useTheme();
  const opacity = useSharedValue(0.5);

  useEffect(() => {
    opacity.value = withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.5, { duration: 700 })), -1, true);
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[styles.base, { width, height, borderRadius: radius, backgroundColor: colors.muted }, animatedStyle, style]}
    />
  );
}

// A stack of Skeleton rows shaped like a list of Cards — convenience for
// the common "loading this list screen" case.
export function SkeletonList({ rows = 4, rowHeight = 72 }: { rows?: number; rowHeight?: number }) {
  return (
    <View style={styles.list}>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} height={rowHeight} radius={radiusScale.xl} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {},
  list: { gap: spacing.md, padding: spacing.lg },
});
