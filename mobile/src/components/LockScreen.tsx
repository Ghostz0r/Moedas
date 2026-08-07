import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { authenticateWithBiometrics, hasBiometricHardware, verifyPin } from "../lib/appLock";
import { useAppLock } from "../lib/AppLockContext";
import { useTheme } from "../lib/ThemeContext";
import { fontFamily, radius, spacing } from "../theme";
import { Button } from "../components/ui/Button";

const PIN_LENGTH = 4;

export function LockScreen() {
  const { colors } = useTheme();
  const { unlock } = useAppLock();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);

  useEffect(() => {
    hasBiometricHardware().then(setBiometricsAvailable);
    tryBiometrics();
    // Only on mount — the user can retry manually via the button below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function tryBiometrics() {
    const available = await hasBiometricHardware();
    if (!available) return;
    const success = await authenticateWithBiometrics();
    if (success) unlock();
  }

  async function handleDigit(digit: string) {
    if (pin.length >= PIN_LENGTH) return;
    const next = pin + digit;
    setPin(next);
    setError(null);
    if (next.length === PIN_LENGTH) {
      const valid = await verifyPin(next);
      if (valid) {
        unlock();
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setError("PIN incorreto.");
        setPin("");
      }
    }
  }

  function handleBackspace() {
    setPin((prev) => prev.slice(0, -1));
    setError(null);
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.iconWrap, { backgroundColor: colors.accent }]}>
        <Ionicons name="lock-closed" size={28} color={colors.primary} />
      </View>
      <Text style={[styles.title, { color: colors.foreground }]}>Moedas bloqueada</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>Introduza o PIN para continuar</Text>

      <View style={styles.dots}>
        {Array.from({ length: PIN_LENGTH }).map((_, i) => (
          <View
            key={i}
            style={[styles.dot, { borderColor: colors.primary }, i < pin.length && { backgroundColor: colors.primary }]}
          />
        ))}
      </View>

      {error && <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text>}

      <View style={styles.keypad}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((key, i) => (
          <View key={i} style={styles.keyWrap}>
            {key !== "" && (
              <Button
                variant="ghost"
                onPress={() => (key === "⌫" ? handleBackspace() : handleDigit(key))}
                style={styles.key}
              >
                {key}
              </Button>
            )}
          </View>
        ))}
      </View>

      {biometricsAvailable && (
        <Button variant="outline" size="sm" onPress={tryBiometrics} style={styles.biometricButton}>
          Usar biometria
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  iconWrap: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", marginBottom: spacing.lg },
  title: { fontFamily: fontFamily.bold, fontSize: 20, marginBottom: spacing.xs },
  subtitle: { fontFamily: fontFamily.regular, fontSize: 13, marginBottom: spacing.xl },
  dots: { flexDirection: "row", gap: spacing.md, marginBottom: spacing.md },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
  error: { fontFamily: fontFamily.regular, fontSize: 12, marginBottom: spacing.md },
  keypad: { flexDirection: "row", flexWrap: "wrap", width: 260, marginTop: spacing.lg },
  keyWrap: { width: "33.33%", alignItems: "center", paddingVertical: spacing.xs },
  key: { width: 64, height: 64, borderRadius: radius.xxl },
  biometricButton: { marginTop: spacing.xl },
});
