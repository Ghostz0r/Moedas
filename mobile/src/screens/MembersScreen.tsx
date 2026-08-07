import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiFetch } from "../lib/apiClient";
import { useAuth } from "../lib/AuthContext";
import { formatDate } from "../lib/format";
import type { Member, PendingInvite } from "../api/types";

export function MembersScreen() {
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
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
      >
        {error && <Text style={styles.error}>{error}</Text>}

        <Text style={styles.sectionTitle}>Membros atuais</Text>
        <View style={styles.card}>
          {(members ?? []).map((member) => (
            <View key={member.userId} style={styles.row}>
              <View style={styles.rowMain}>
                <Text style={styles.rowLabel}>{member.email}</Text>
                <Text style={styles.rowSubLabel}>{member.role === "owner" ? "Proprietário" : "Membro"}</Text>
              </View>
              {isOwner && member.userId !== session?.user.id && (
                <Pressable onPress={() => confirmRemove(member)}>
                  <Text style={styles.deleteLink}>Remover</Text>
                </Pressable>
              )}
            </View>
          ))}
        </View>

        {isOwner && pendingInvites.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Convites pendentes</Text>
            <View style={styles.card}>
              {pendingInvites.map((invite) => (
                <View key={invite.id} style={styles.row}>
                  <View style={styles.rowMain}>
                    <Text style={styles.rowLabel}>{invite.email}</Text>
                    <Text style={styles.rowSubLabel}>Expira {formatDate(invite.expiresAt)}</Text>
                  </View>
                </View>
              ))}
            </View>
          </>
        )}

        {isOwner && (
          <Pressable style={styles.inviteButton} onPress={() => setIsInviteOpen(true)}>
            <Text style={styles.inviteButtonText}>+ Convidar membro</Text>
          </Pressable>
        )}
      </ScrollView>

      <InviteModal visible={isInviteOpen} onClose={() => setIsInviteOpen(false)} onInvited={load} />
    </View>
  );
}

function InviteModal({ visible, onClose, onInvited }: { visible: boolean; onClose: () => void; onInvited: () => void }) {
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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>Convidar membro</Text>
          <TextInput
            style={styles.input}
            placeholder="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          {error && <Text style={styles.error}>{error}</Text>}
          <View style={styles.modalActions}>
            <Pressable style={styles.cancelButton} onPress={onClose} disabled={isSaving}>
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </Pressable>
            <Pressable style={styles.saveButton} onPress={handleSave} disabled={isSaving}>
              {isSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Convidar</Text>}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  content: { padding: 16 },
  error: { color: "#dc2626", marginBottom: 12 },
  sectionTitle: { fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 8, marginTop: 8 },
  card: { backgroundColor: "#f9fafb", borderRadius: 12, marginBottom: 8 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#e5e7eb",
  },
  rowMain: { flex: 1 },
  rowLabel: { fontSize: 14, fontWeight: "500", color: "#111827" },
  rowSubLabel: { fontSize: 12, color: "#6b7280", marginTop: 2 },
  deleteLink: { fontSize: 12, color: "#dc2626" },
  inviteButton: { alignSelf: "flex-start", backgroundColor: "#2563eb", borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10, marginTop: 12 },
  inviteButtonText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", alignItems: "center", justifyContent: "center", padding: 24 },
  modal: { backgroundColor: "#fff", borderRadius: 16, padding: 20, width: "100%" },
  modalTitle: { fontSize: 16, fontWeight: "700", marginBottom: 12 },
  input: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    marginBottom: 12,
  },
  modalActions: { flexDirection: "row", gap: 8, justifyContent: "flex-end" },
  cancelButton: { paddingVertical: 10, paddingHorizontal: 12 },
  cancelButtonText: { color: "#6b7280", fontWeight: "600", fontSize: 13 },
  saveButton: { backgroundColor: "#2563eb", borderRadius: 8, paddingVertical: 10, paddingHorizontal: 16 },
  saveButtonText: { color: "#fff", fontWeight: "600", fontSize: 13 },
});
