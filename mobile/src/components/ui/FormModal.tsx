import { Modal, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../lib/ThemeContext";
import { radius, spacing } from "../../theme";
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
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <View style={[styles.modal, { backgroundColor: colors.card }]}>
          <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
          {children}
          {error && <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text>}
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
  backdrop: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  modal: { borderRadius: radius.xxl, padding: spacing.xl, width: "100%" },
  title: { fontFamily: "Inter_700Bold", fontSize: 17, marginBottom: spacing.md },
  error: { fontSize: 13, marginTop: spacing.sm, fontFamily: "Inter_400Regular" },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.lg },
  extraActionSlot: { marginRight: "auto" },
  submitButton: { minWidth: 84 },
});
