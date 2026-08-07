import { Pressable, StyleSheet, Text, View } from "react-native";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import Animated, { useAnimatedStyle, withTiming } from "react-native-reanimated";
import { useTheme } from "../lib/ThemeContext";
import { fontFamily, spacing } from "../theme";

const ICONS: Record<string, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  Painel: { active: "home", inactive: "home-outline" },
  "Transações": { active: "swap-horizontal", inactive: "swap-horizontal-outline" },
  Contas: { active: "wallet", inactive: "wallet-outline" },
  Mais: { active: "grid", inactive: "grid-outline" },
  "Definições": { active: "settings", inactive: "settings-outline" },
};

// Custom tab bar: icons + labels, an animated active indicator dot, and
// haptic feedback on press — replaces React Navigation's default bar.
export function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { colors, shadows } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom || spacing.sm }, shadows.md]}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const isFocused = state.index === index;
        const icons = ICONS[route.name];
        const badgeCount = (options as { tabBarBadge?: number }).tabBarBadge;

        function handlePress() {
          Haptics.selectionAsync();
          const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        }

        return (
          <Pressable
            key={route.key}
            onPress={handlePress}
            style={styles.tab}
            accessibilityRole="button"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={route.name}
            hitSlop={6}
          >
            <View style={styles.iconWrap}>
              <Ionicons
                name={isFocused ? icons?.active ?? "ellipse" : icons?.inactive ?? "ellipse-outline"}
                size={23}
                color={isFocused ? colors.primary : colors.mutedForeground}
              />
              {!!badgeCount && (
                <View style={[styles.badge, { backgroundColor: colors.destructive, borderColor: colors.card }]}>
                  <Text style={styles.badgeText}>{badgeCount > 9 ? "9+" : badgeCount}</Text>
                </View>
              )}
            </View>
            <Text style={[styles.label, { color: isFocused ? colors.primary : colors.mutedForeground }]} numberOfLines={1}>
              {route.name}
            </Text>
            <ActiveIndicator active={isFocused} color={colors.primary} />
          </Pressable>
        );
      })}
    </View>
  );
}

function ActiveIndicator({ active, color }: { active: boolean; color: string }) {
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: withTiming(active ? 1 : 0, { duration: 180 }),
    transform: [{ scale: withTiming(active ? 1 : 0.4, { duration: 180 }) }],
  }));

  return <Animated.View style={[styles.indicator, { backgroundColor: color }, animatedStyle]} />;
}

const styles = StyleSheet.create({
  container: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2, paddingVertical: spacing.xs },
  iconWrap: { position: "relative" },
  badge: {
    position: "absolute",
    top: -4,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  badgeText: { color: "#fff", fontSize: 9, fontFamily: fontFamily.semibold },
  label: { fontFamily: fontFamily.medium, fontSize: 10.5 },
  indicator: { width: 4, height: 4, borderRadius: 2, marginTop: 2 },
});
