import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "../lib/AuthContext";
import { supabase } from "../lib/supabase";

// Bank-connection management (Enable Banking) stays a web-only flow for now
// — Phase 3 of the api-mobile plan adds a "Ligar conta bancária" entry here
// that hands off to the web via a one-time magic link + in-app browser,
// rather than reimplementing the OAuth redirect natively.
export function DefinicoesScreen() {
  const { session } = useAuth();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Definições</Text>
      {session?.user.email && <Text style={styles.email}>{session.user.email}</Text>}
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
