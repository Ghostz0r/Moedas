import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../lib/apiClient";
import { useAuth } from "../lib/AuthContext";
import { formatDate } from "../lib/format";
import type { Member, PendingInvite } from "../api/types";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { FormModal } from "../components/ui/FormModal";
import { Button } from "../components/ui/Button";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import { SkeletonList } from "../components/ui/Skeleton";
import { Badge } from "../components/ui/Badge";

export function MembersScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const { session } = useAuth();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isInviteOpen, setIsInviteOpen] = useState(false);

  const isOwner = members?.find((m) => m.userId === session?.user.id)?.role === "owner";

  const load = useCallback(async () => {
    setError(null);
    try {
      const result = await apiFetch<{ members: Member[]; pendingInvites: PendingInvite[] }>("/api/v1/household/members");
      setMembers(result.members);
      setPendingInvites(result.pendingInvites);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function handleRefresh() {
    setIsRefreshing(true);
    await load();
    setIsRefreshing(false);
  }

  function confirmRemove(member: Member) {
    Alert.alert("Remover membro", `Remover ${member.email} deste agregado?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Remover",
        style: "destructive",
        onPress: async () => {
          try {
            await apiFetch(`/api/v1/household/members/${member.userId}`, { method: "DELETE" });
            load();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Ocorreu um erro.");
          }
        },
      },
    ]);
  }

  if (!members && !error) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Membros" />
        <SkeletonList rows={3} rowHeight={56} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
      >
        <ScreenHeader title="Membros" />
        {error && <Text style={styles.error}>{error}</Text>}

        <Text style={styles.sectionTitle}>Membros atuais</Text>
        <Card style={styles.card}>
          {(members ?? []).map((member, i) => (
            <View key={member.userId} style={[styles.row, i === (members?.length ?? 0) - 1 && styles.rowLast]}>
              <View style={styles.rowMain}>
                <Text style={styles.rowLabel}>{member.email}</Text>
                <Badge variant={member.role === "owner" ? "default" : "secondary"}>{member.role === "owner" ? "Proprietário" : "Membro"}</Badge>
              </View>
              {isOwner && member.userId !== session?.user.id && (
                <Pressable onPress={() => confirmRemove(member)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remover ${member.email}`}>
                  <Text style={styles.deleteLink}>Remover</Text>
                </Pressable>
              )}
            </View>
          ))}
        </Card>

        {isOwner && pendingInvites.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Convites pendentes</Text>
            <Card style={styles.card}>
              {pendingInvites.map((invite, i) => (
                <View key={invite.id} style={[styles.row, i === pendingInvites.length - 1 && styles.rowLast]}>
                  <View style={styles.rowMain}>
                    <Text style={styles.rowLabel}>{invite.email}</Text>
                    <Text style={styles.rowSubLabel}>Expira {formatDate(invite.expiresAt)}</Text>
                  </View>
                </View>
              ))}
            </Card>
          </>
        )}

        {isOwner && (
          <Button size="sm" onPress={() => setIsInviteOpen(true)} style={styles.inviteButton}>
            + Convidar membro
          </Button>
        )}
      </ScrollView>

      <InviteModal visible={isInviteOpen} onClose={() => setIsInviteOpen(false)} onInvited={load} />
    </View>
  );
}

function InviteModal({ visible, onClose, onInvited }: { visible: boolean; onClose: () => void; onInvited: () => void }) {
  const styles = useThemedStyles(makeStyles);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave() {
    setError(null);
    setIsSaving(true);
    try {
      await apiFetch("/api/v1/household/members", { method: "POST", body: JSON.stringify({ email }) });
      setEmail("");
      onInvited();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <FormModal visible={visible} title="Convidar membro" onClose={onClose} onSubmit={handleSave} submitLabel="Convidar" isSubmitting={isSaving} error={error}>
      <Input placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} style={styles.input} />
    </FormModal>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
    content: { paddingBottom: spacing.xxl },
    error: { color: colors.destructive, marginBottom: spacing.md, fontFamily: fontFamily.regular },
    sectionTitle: { fontFamily: fontFamily.semibold, fontSize: 13, color: colors.secondaryForeground, marginBottom: spacing.sm, marginTop: spacing.sm },
    card: { padding: 0, overflow: "hidden" },
    row: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    rowLast: { borderBottomWidth: 0 },
    rowMain: { flex: 1, gap: 4 },
    rowLabel: { fontFamily: fontFamily.medium, fontSize: 14, color: colors.foreground },
    rowSubLabel: { fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground, marginTop: 2 },
    deleteLink: { fontSize: 12, color: colors.destructive, fontFamily: fontFamily.regular },
    inviteButton: { alignSelf: "flex-start", marginTop: spacing.lg },
    input: { marginBottom: spacing.md },
  });
}
