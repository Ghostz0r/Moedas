import { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from "react-native";
import { supabase } from "../lib/supabase";
import { useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, radius, spacing } from "../theme";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Card } from "../components/ui/Card";

export function LoginScreen() {
  const styles = useThemedStyles(makeStyles);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    setError(null);
    setIsSubmitting(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    setIsSubmitting(false);
    if (signInError) {
      setError("Email ou palavra-passe inválidos.");
    }
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.brand}>
        <View style={styles.logoBadge} />
        <Text style={styles.title}>Moedas</Text>
      </View>
      <Card style={styles.card}>
        <Input
          placeholder="Email"
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
          style={styles.input}
          accessibilityLabel="Email"
        />
        <Input
          placeholder="Palavra-passe"
          secureTextEntry
          autoComplete="password"
          value={password}
          onChangeText={setPassword}
          style={styles.input}
          accessibilityLabel="Palavra-passe"
        />
        {error && <Text style={styles.error}>{error}</Text>}
        <Button onPress={handleSubmit} loading={isSubmitting} style={styles.submitButton}>
          Entrar
        </Button>
      </Card>
    </KeyboardAvoidingView>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, justifyContent: "center", padding: spacing.xl, backgroundColor: colors.background },
    brand: { alignItems: "center", marginBottom: spacing.xxl },
    logoBadge: { width: 40, height: 40, borderRadius: radius.lg, backgroundColor: colors.primary, marginBottom: spacing.md },
    title: { fontFamily: fontFamily.bold, fontSize: 22, color: colors.foreground },
    card: { gap: 0 },
    input: { marginBottom: spacing.md },
    error: { color: colors.destructive, fontSize: 13, marginBottom: spacing.md, fontFamily: fontFamily.regular },
    submitButton: { marginTop: spacing.xs },
  });
}
