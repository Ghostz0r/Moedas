import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ReactNode } from "react";
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import type { SharedValue } from "react-native-reanimated";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { fontFamily } from "../../theme";

type Action = {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  onPress: () => void;
};

// Swipe-to-reveal row actions (delete, and any other action passed in),
// replacing the app's earlier long-press Alert.alert delete pattern.
export function SwipeableRow({ children, actions }: { children: ReactNode; actions: Action[] }) {
  if (actions.length === 0) return <>{children}</>;

  return (
    <Swipeable
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      renderRightActions={(progress) => (
        <View style={styles.actionsRow}>
          {actions.map((action) => (
            <SwipeAction key={action.key} action={action} progress={progress} />
          ))}
        </View>
      )}
    >
      {children}
    </Swipeable>
  );
}

function SwipeAction({ action, progress }: { action: Action; progress: SharedValue<number> }) {
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: Math.min(1, progress.value) }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        style={[styles.action, { backgroundColor: action.color }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          action.onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={action.label}
      >
        <Ionicons name={action.icon} size={20} color="#fff" />
        <Text style={styles.actionLabel}>{action.label}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  actionsRow: { flexDirection: "row" },
  action: { width: 76, alignItems: "center", justifyContent: "center", gap: 2 },
  actionLabel: { color: "#fff", fontFamily: fontFamily.semibold, fontSize: 11 },
});

export type { Action as SwipeableRowAction };
