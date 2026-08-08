import { ActivityIndicator, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import { AuthProvider, useAuth } from "./src/lib/AuthContext";
import { ThemeProvider, useTheme } from "./src/lib/ThemeContext";
import { AppLockProvider, useAppLock } from "./src/lib/AppLockContext";
import { LockScreen } from "./src/components/LockScreen";
import { LoginScreen } from "./src/screens/LoginScreen";
import { RootNavigator } from "./src/navigation/RootNavigator";
import { colors } from "./src/theme";

function AuthenticatedApp() {
  const { isLocked, isReady } = useAppLock();

  if (!isReady) return null;
  if (isLocked) return <LockScreen />;
  return <RootNavigator />;
}

function AppContent() {
  const { session, isLoading } = useAuth();
  const { colors: themeColors } = useTheme();

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: themeColors.background }]}>
        <ActivityIndicator color={themeColors.primary} />
      </View>
    );
  }

  if (!session) return <LoginScreen />;

  return (
    <AppLockProvider>
      <AuthenticatedApp />
    </AppLockProvider>
  );
}

function ThemedStatusBar() {
  const { resolvedMode } = useTheme();
  return <StatusBar style={resolvedMode === "dark" ? "light" : "dark"} />;
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={styles.flex}>
        <ThemeProvider>
          <AuthProvider>
            <AppContent />
            <ThemedStatusBar />
          </AuthProvider>
        </ThemeProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
});
