import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useAuth } from "../lib/AuthContext";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/apiClient";
import { colors, spacing } from "../theme";
import { Button } from "../components/ui/Button";
import { ScreenHeader } from "../components/ui/ScreenHeader";

// Enable Banking's OAuth redirect flow is unmodified and stays web-only —
// this mints a one-time magic link into vendora.pt's existing bank-connect
// page and opens it in an in-app browser, already logged in. See the
// api-mobile plan's Phase 3 section for why (no deep-linking built for
// this, and Enable Banking's app registration is tied to vendora.pt
// specifically regardless of which deployment served this request).
export function DefinicoesScreen() {
  const { session } = useAuth();
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConnectBank() {
    setError(null);
    setIsConnecting(true);
    try {
      const { url } = await apiFetch<{ url: string }>("/api/v1/bank/web-handoff", { method: "POST" });
      await WebBrowser.openAuthSessionAsync(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsConnecting(false);
    }
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title="Definições" />
      {session?.user.email && <Text style={styles.email}>{session.user.email}</Text>}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Ligações bancárias</Text>
        <Button variant="outline" size="sm" onPress={handleConnectBank} loading={isConnecting} style={styles.selfStart}>
          Ligar conta bancária
        </Button>
        {error && <Text style={styles.error}>{error}</Text>}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Legal</Text>
        <Pressable onPress={() => WebBrowser.openBrowserAsync("https://vendora.pt/privacidade")}>
          <Text style={styles.legalLink}>Política de privacidade</Text>
        </Pressable>
        <Pressable onPress={() => WebBrowser.openBrowserAsync("https://vendora.pt/termos")}>
          <Text style={styles.legalLink}>Termos de utilização</Text>
        </Pressable>
      </View>

      <Button variant="destructive" size="sm" onPress={() => supabase.auth.signOut()} style={styles.selfStart}>
        Terminar sessão
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
  email: { fontFamily: "Inter_400Regular", fontSize: 14, color: colors.mutedForeground, marginTop: -spacing.md, marginBottom: spacing.xl },
  section: { marginBottom: spacing.xl },
  sectionTitle: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: colors.secondaryForeground, marginBottom: spacing.sm },
  selfStart: { alignSelf: "flex-start" },
  error: { color: colors.destructive, fontSize: 13, marginTop: spacing.sm, fontFamily: "Inter_400Regular" },
  legalLink: { color: colors.primary, fontSize: 14, marginBottom: spacing.sm, fontFamily: "Inter_400Regular" },
});
