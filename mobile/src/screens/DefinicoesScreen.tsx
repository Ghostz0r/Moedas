import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useAuth } from "../lib/AuthContext";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/apiClient";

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
      <Text style={styles.title}>Definições</Text>
      {session?.user.email && <Text style={styles.email}>{session.user.email}</Text>}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Ligações bancárias</Text>
        <Pressable
          style={[styles.bankButton, isConnecting && styles.buttonDisabled]}
          onPress={handleConnectBank}
          disabled={isConnecting}
        >
          {isConnecting ? (
            <ActivityIndicator color="#2563eb" />
          ) : (
            <Text style={styles.bankButtonText}>Ligar conta bancária</Text>
          )}
        </Pressable>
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

      <Pressable style={styles.signOutButton} onPress={() => supabase.auth.signOut()}>
        <Text style={styles.signOutText}>Terminar sessão</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", padding: 16 },
  title: { fontSize: 24, fontWeight: "700", marginBottom: 8 },
  email: { fontSize: 14, color: "#6b7280", marginBottom: 24 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 8 },
  bankButton: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: "#2563eb",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  buttonDisabled: { opacity: 0.6 },
  bankButtonText: { color: "#2563eb", fontWeight: "600" },
  error: { color: "#dc2626", fontSize: 13, marginTop: 8 },
  legalLink: { color: "#2563eb", fontSize: 14, marginBottom: 8 },
  signOutButton: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: "#dc2626",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  signOutText: { color: "#dc2626", fontWeight: "600" },
});
