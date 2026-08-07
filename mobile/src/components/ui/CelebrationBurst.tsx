import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  Easing,
  type SharedValue,
} from "react-native-reanimated";
import { useTheme } from "../../lib/ThemeContext";

const PARTICLE_COLORS_KEYS = ["primary", "success", "warning", "vizSeries2", "vizSeries3"] as const;
const PARTICLE_COUNT = 10;

// Lightweight reanimated "burst" — a ring of dots scaling/fading outward —
// used on goal completion instead of a heavy confetti dependency.
export function CelebrationBurst({ trigger }: { trigger: boolean }) {
  const { colors } = useTheme();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (trigger) {
      progress.value = 0;
      progress.value = withDelay(80, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
    }
  }, [trigger, progress]);

  if (!trigger) return null;

  return (
    <View style={styles.container} pointerEvents="none">
      {Array.from({ length: PARTICLE_COUNT }).map((_, i) => (
        <Particle key={i} index={i} progress={progress} color={colors[PARTICLE_COLORS_KEYS[i % PARTICLE_COLORS_KEYS.length]]} />
      ))}
    </View>
  );
}

function Particle({ index, progress, color }: { index: number; progress: SharedValue<number>; color: string }) {
  const angle = (index / PARTICLE_COUNT) * Math.PI * 2;
  const distance = 70;

  const animatedStyle = useAnimatedStyle(() => {
    const eased = progress.value;
    return {
      opacity: withSequence(withTiming(1, { duration: 100 }), withTiming(0, { duration: 700 })),
      transform: [
        { translateX: Math.cos(angle) * distance * eased },
        { translateY: Math.sin(angle) * distance * eased },
        { scale: 1 - eased * 0.4 },
      ],
    };
  });

  return <Animated.View style={[styles.particle, { backgroundColor: color }, animatedStyle]} />;
}

const styles = StyleSheet.create({
  container: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  particle: { position: "absolute", width: 10, height: 10, borderRadius: 5 },
});
