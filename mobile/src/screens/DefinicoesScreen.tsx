import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { useAuth } from "../lib/AuthContext";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/apiClient";
import { isAppLockEnabled, enableAppLock, disableAppLock, hasBiometricHardware } from "../lib/appLock";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeMode } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, spacing } from "../theme";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Chip } from "../components/ui/Chip";
import { FormModal } from "../components/ui/FormModal";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import appConfig from "../../app.json";

const THEME_OPTIONS: { mode: ThemeMode; label: string }[] = [
  { mode: "system", label: "Sistema" },
  { mode: "light", label: "Claro" },
  { mode: "dark", label: "Escuro" },
];

// Enable Banking's OAuth redirect flow is unmodified and stays web-only —
// this mints a one-time magic link into vendora.pt's existing bank-connect
// page and opens it in an in-app browser, already logged in. See the
// api-mobile plan's Phase 3 section for why (no deep-linking built for
// this, and Enable Banking's app registration is tied to vendora.pt
// specifically regardless of which deployment served this request).
export function DefinicoesScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors, mode, setMode } = useTheme();
  const { session } = useAuth();
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockEnabled, setLockEnabled] = useState(false);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);

  useEffect(() => {
    isAppLockEnabled().then(setLockEnabled);
    hasBiometricHardware().then(setBiometricsAvailable);
  }, []);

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

  function handleToggleLock(value: boolean) {
    if (value) {
      setIsPinModalOpen(true);
    } else {
      Alert.alert("Desativar bloqueio", "Tem a certeza?", [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Desativar",
          style: "destructive",
          onPress: async () => {
            await disableAppLock();
            setLockEnabled(false);
          },
        },
      ]);
    }
  }

  function handleSignOut() {
    Alert.alert("Terminar sessão", "Tem a certeza que quer sair?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Terminar sessão", style: "destructive", onPress: () => supabase.auth.signOut() },
    ]);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ScreenHeader title="Definições" />

      <Section title="Perfil">
        <SettingsRow icon="person-circle-outline" label={session?.user.email ?? ""} />
      </Section>

      <Section title="Aparência">
        <View style={styles.themeRow}>
          {THEME_OPTIONS.map((opt) => (
            <Chip key={opt.mode} label={opt.label} selected={mode === opt.mode} onPress={() => setMode(opt.mode)} />
          ))}
        </View>
      </Section>

      <Section title="Segurança">
        <SettingsRow
          icon="link-outline"
          label="Ligar conta bancária"
          onPress={handleConnectBank}
          loading={isConnecting}
        />
        <SettingsRow
          icon="lock-closed-outline"
          label="Bloqueio da aplicação"
          last
          right={<Switch value={lockEnabled} onValueChange={handleToggleLock} trackColor={{ true: colors.primary, false: colors.border }} />}
        />
        {error && <Text style={styles.error}>{error}</Text>}
      </Section>

      <Section title="Dados">
        <SettingsRow
          icon="cloud-upload-outline"
          label="Importar CSV"
          last
          onPress={() => WebBrowser.openBrowserAsync("https://vendora.pt/transacoes")}
        />
      </Section>

      <Section title="Sobre">
        <SettingsRow icon="document-text-outline" label="Política de privacidade" onPress={() => WebBrowser.openBrowserAsync("https://vendora.pt/privacidade")} />
        <SettingsRow icon="document-text-outline" label="Termos de utilização" onPress={() => WebBrowser.openBrowserAsync("https://vendora.pt/termos")} />
        <SettingsRow icon="information-circle-outline" label="Versão" last right={<Text style={styles.versionText}>{appConfig.expo.version}</Text>} />
      </Section>

      <Button variant="destructive" size="sm" onPress={handleSignOut} style={styles.signOutButton}>
        Terminar sessão
      </Button>

      <SetPinModal
        visible={isPinModalOpen}
        biometricsAvailable={biometricsAvailable}
        onClose={() => setIsPinModalOpen(false)}
        onSaved={() => {
          setLockEnabled(true);
          setIsPinModalOpen(false);
        }}
      />
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Card style={styles.sectionCard}>{children}</Card>
    </View>
  );
}

function SettingsRow({
  icon,
  label,
  onPress,
  right,
  loading,
  last,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress?: () => void;
  right?: React.ReactNode;
  loading?: boolean;
  last?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const content = (
    <View style={[styles.row, last && styles.rowLast]}>
      <View style={styles.rowIconWrap}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <Text style={styles.rowLabel} numberOfLines={1}>
        {label}
      </Text>
      {right ?? (onPress && !loading ? <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} /> : null)}
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} disabled={loading}>
      {content}
    </Pressable>
  );
}

function SetPinModal({
  visible,
  biometricsAvailable,
  onClose,
  onSaved,
}: {
  visible: boolean;
  biometricsAvailable: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave() {
    if (pin.length !== 4) {
      setError("O PIN deve ter 4 dígitos.");
      return;
    }
    if (pin !== confirmPin) {
      setError("Os PINs não coincidem.");
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      await enableAppLock(pin);
      setPin("");
      setConfirmPin("");
      onSaved();
    } catch {
      setError("Não foi possível ativar o bloqueio.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <FormModal visible={visible} title="Definir PIN" onClose={onClose} onSubmit={handleSave} submitLabel="Ativar" isSubmitting={isSaving} error={error}>
      <Input
        placeholder="Novo PIN (4 dígitos)"
        keyboardType="number-pad"
        maxLength={4}
        secureTextEntry
        value={pin}
        onChangeText={setPin}
        style={styles.input}
      />
      <Input
        placeholder="Confirmar PIN"
        keyboardType="number-pad"
        maxLength={4}
        secureTextEntry
        value={confirmPin}
        onChangeText={setConfirmPin}
        style={styles.input}
      />
      {biometricsAvailable && <Text style={styles.hint}>Também poderá desbloquear com a biometria do dispositivo.</Text>}
    </FormModal>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxl },
    section: { marginBottom: spacing.lg },
    sectionTitle: { fontFamily: fontFamily.semibold, fontSize: 12, color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.3, marginBottom: spacing.sm },
    sectionCard: { padding: 0, overflow: "hidden" },
    themeRow: { flexDirection: "row", gap: spacing.sm, padding: spacing.lg },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    rowLast: { borderBottomWidth: 0 },
    rowIconWrap: { width: 28, alignItems: "center" },
    rowLabel: { flex: 1, fontFamily: fontFamily.regular, fontSize: 14, color: colors.foreground },
    versionText: { fontFamily: fontFamily.regular, fontSize: 13, color: colors.mutedForeground },
    error: { color: colors.destructive, fontSize: 13, padding: spacing.md, fontFamily: fontFamily.regular },
    signOutButton: { alignSelf: "flex-start", marginTop: spacing.md },
    input: { marginBottom: spacing.md },
    hint: { fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground },
  });
}
