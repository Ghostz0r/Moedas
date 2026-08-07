import { Modal, StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing } from "../../theme";
import { Button } from "./Button";

// Shared shell for the app's many create/edit bottom-of-screen dialogs
// (quick-add transaction, set budget, new goal, new debt, invite member,
// etc.) — was previously duplicated ad-hoc in ~8 different screens.
export function FormModal({
  visible,
  title,
  onClose,
  onSubmit,
  submitLabel = "Guardar",
  isSubmitting = false,
  error,
  extraAction,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel?: string;
  isSubmitting?: boolean;
  error?: string | null;
  extraAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <Text style={styles.title}>{title}</Text>
          {children}
          {error && <Text style={styles.error}>{error}</Text>}
          <View style={styles.actions}>
            <View style={styles.extraActionSlot}>{extraAction}</View>
            <Button variant="ghost" size="sm" onPress={onClose} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button size="sm" onPress={onSubmit} loading={isSubmitting} style={styles.submitButton}>
              {submitLabel}
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.45)", alignItems: "center", justifyContent: "center", padding: spacing.xl },
  modal: { backgroundColor: colors.card, borderRadius: radius.xxl, padding: spacing.xl, width: "100%" },
  title: { fontFamily: "Inter_700Bold", fontSize: 17, color: colors.foreground, marginBottom: spacing.md },
  error: { color: colors.destructive, fontSize: 13, marginTop: spacing.sm, fontFamily: "Inter_400Regular" },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.lg },
  extraActionSlot: { marginRight: "auto" },
  submitButton: { minWidth: 84 },
});
