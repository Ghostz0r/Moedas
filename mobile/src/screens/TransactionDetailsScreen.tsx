import { useCallback, useState } from "react";
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents, formatDate } from "../lib/format";
import { pickAttachmentFromLibrary, captureAttachmentPhoto, deleteAttachment, getAttachmentSignedUrl } from "../lib/attachments";
import type { Account, Attachment, Category, Transaction } from "../api/types";
import type { TransacoesStackParamList } from "../navigation/TransacoesStackNavigator";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, radius, spacing } from "../theme";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Chip } from "../components/ui/Chip";
import { FormModal } from "../components/ui/FormModal";
import { IconBadge } from "../components/ui/IconBadge";

type Props = NativeStackNavigationProp<TransacoesStackParamList, "TransactionDetails">;

export function TransactionDetailsScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const navigation = useNavigation<Props>();
  const route = useRoute<RouteProp<TransacoesStackParamList, "TransactionDetails">>();

  const [transaction, setTransaction] = useState<Transaction>(route.params.transaction);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [attachments, setAttachments] = useState<Attachment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [accountsList, categoriesList, attachmentsList] = await Promise.all([
        apiFetch<Account[]>("/api/v1/accounts"),
        apiFetch<Category[]>("/api/v1/categories"),
        apiFetch<Attachment[]>(`/api/v1/transactions/${transaction.id}/attachments`),
      ]);
      setAccounts(accountsList);
      setCategories(categoriesList);
      setAttachments(attachmentsList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    }
  }, [transaction.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function confirmDelete() {
    Alert.alert("Eliminar transação", "Esta ação não pode ser desfeita.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          try {
            await apiFetch(`/api/v1/transactions/${transaction.id}`, { method: "DELETE" });
            navigation.goBack();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Ocorreu um erro.");
          }
        },
      },
    ]);
  }

  async function handleDuplicate() {
    setIsBusy(true);
    try {
      await apiFetch(`/api/v1/transactions/${transaction.id}/duplicate`, { method: "POST" });
      Alert.alert("Transação duplicada", "Foi criada uma cópia com a data de hoje.");
      navigation.goBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsBusy(false);
    }
  }

  function confirmDeleteAttachment(attachment: Attachment) {
    Alert.alert("Eliminar anexo", `Eliminar "${attachment.fileName}"?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteAttachment(attachment.id);
            setAttachments((prev) => (prev ?? []).filter((a) => a.id !== attachment.id));
          } catch (err) {
            setError(err instanceof Error ? err.message : "Ocorreu um erro.");
          }
        },
      },
    ]);
  }

  async function handleOpenAttachment(attachment: Attachment) {
    const url = await getAttachmentSignedUrl(attachment.storagePath);
    if (url) await WebBrowser.openBrowserAsync(url);
  }

  function handleAddAttachment() {
    Alert.alert("Adicionar anexo", undefined, [
      { text: "Cancelar", style: "cancel" },
      { text: "Câmara", onPress: () => runUpload(captureAttachmentPhoto) },
      { text: "Galeria", onPress: () => runUpload(pickAttachmentFromLibrary) },
    ]);
  }

  async function runUpload(picker: (transactionId: string) => Promise<Attachment | null>) {
    setIsUploading(true);
    setError(null);
    try {
      const attachment = await picker(transaction.id);
      if (attachment) setAttachments((prev) => [...(prev ?? []), attachment]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsUploading(false);
    }
  }

  const isExpense = transaction.amountCents < 0;
  const iconTint = isExpense ? colors.primary : colors.success;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.heroSection}>
        <IconBadge categoryName={transaction.categoryName} kind={isExpense ? "expense" : "income"} size={56} />
        <Text style={styles.heroTitle}>{transaction.description || transaction.categoryName || "Sem descrição"}</Text>
        <Text style={[styles.heroAmount, { color: isExpense ? colors.foreground : colors.success }]}>
          {isExpense ? "" : "+"}
          {formatAmountCents(transaction.amountCents)}
        </Text>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      <Card style={styles.infoCard}>
        <InfoRow label="Conta" value={transaction.accountName} />
        <InfoRow
          label="Categoria"
          value={transaction.categoryName ?? "Sem categoria"}
          onPress={() => setIsCategoryOpen(true)}
          iconColor={iconTint}
        />
        <InfoRow label="Data" value={formatDate(transaction.date)} last />
      </Card>

      {transaction.notes && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notas</Text>
          <Card style={styles.notesCard}>
            <Text style={styles.notesText}>{transaction.notes}</Text>
          </Card>
        </View>
      )}

      {transaction.splits.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Divisão da transação</Text>
          <Card style={styles.card}>
            {transaction.splits.map((split, i) => (
              <View key={i} style={[styles.splitRow, i === transaction.splits.length - 1 && styles.rowLast]}>
                <Text style={styles.splitLabel}>{split.categoryName ?? "Sem categoria"}</Text>
                <Text style={styles.splitValue}>{formatAmountCents(split.amountCents)}</Text>
              </View>
            ))}
          </Card>
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Anexos</Text>
          <Button size="sm" variant="ghost" onPress={handleAddAttachment} loading={isUploading}>
            + Adicionar
          </Button>
        </View>
        {attachments === null ? (
          <ActivityIndicator color={colors.primary} />
        ) : attachments.length === 0 ? (
          <Text style={styles.emptyAttachments}>Sem anexos.</Text>
        ) : (
          <View style={styles.attachmentGrid}>
            {attachments.map((attachment) => (
              <View key={attachment.id} style={styles.attachmentTile}>
                <Pressable
                  onPress={() => handleOpenAttachment(attachment)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Abrir ${attachment.fileName}`}
                >
                  <Ionicons name="document-attach" size={22} color={colors.primary} />
                </Pressable>
                <Text style={styles.attachmentName} numberOfLines={1}>
                  {attachment.fileName}
                </Text>
                <Pressable
                  onPress={() => confirmDeleteAttachment(attachment)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Eliminar ${attachment.fileName}`}
                >
                  <Ionicons name="close-circle" size={16} color={colors.destructive} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>

      <View style={styles.actionsRow}>
        <Button variant="outline" size="sm" onPress={() => setIsEditOpen(true)} style={styles.actionButton}>
          Editar
        </Button>
        <Button variant="outline" size="sm" onPress={handleDuplicate} loading={isBusy} style={styles.actionButton}>
          Duplicar
        </Button>
        <Button variant="destructive" size="sm" onPress={confirmDelete} style={styles.actionButton}>
          Eliminar
        </Button>
      </View>

      <RecategorizeModal
        visible={isCategoryOpen}
        categories={categories}
        currentCategoryId={transaction.categoryId}
        onClose={() => setIsCategoryOpen(false)}
        onSaved={(categoryId, categoryName) => setTransaction((prev) => ({ ...prev, categoryId, categoryName }))}
        transactionId={transaction.id}
      />

      <EditTransactionModal
        visible={isEditOpen}
        transaction={transaction}
        accounts={accounts}
        categories={categories}
        onClose={() => setIsEditOpen(false)}
        onSaved={(updated) => setTransaction(updated)}
      />
    </ScrollView>
  );
}

function InfoRow({
  label,
  value,
  onPress,
  iconColor,
  last,
}: {
  label: string;
  value: string;
  onPress?: () => void;
  iconColor?: string;
  last?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const content = (
    <View style={[styles.infoRow, last && styles.rowLast]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <View style={styles.infoValueWrap}>
        <Text style={styles.infoValue}>{value}</Text>
        {onPress && <Ionicons name="chevron-forward" size={16} color={iconColor ?? colors.mutedForeground} />}
      </View>
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${value}`}>
      {content}
    </Pressable>
  );
}

function RecategorizeModal({
  visible,
  categories,
  currentCategoryId,
  onClose,
  onSaved,
  transactionId,
}: {
  visible: boolean;
  categories: Category[];
  currentCategoryId: string | null;
  onClose: () => void;
  onSaved: (categoryId: string | null, categoryName: string | null) => void;
  transactionId: string;
}) {
  const [selected, setSelected] = useState<string | null>(currentCategoryId);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const styles = useThemedStyles(makeStyles);

  async function handleSave() {
    setIsSaving(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/transactions/${transactionId}/category`, {
        method: "PATCH",
        body: JSON.stringify({ categoryId: selected }),
      });
      const category = categories.find((c) => c.id === selected);
      onSaved(selected, category?.name ?? null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <FormModal visible={visible} title="Recategorizar" onClose={onClose} onSubmit={handleSave} isSubmitting={isSaving} error={error}>
      <View style={styles.chipWrap}>
        {categories.map((c) => (
          <Chip key={c.id} label={c.name} selected={selected === c.id} onPress={() => setSelected(c.id)} />
        ))}
      </View>
    </FormModal>
  );
}

function EditTransactionModal({
  visible,
  transaction,
  accounts,
  categories,
  onClose,
  onSaved,
}: {
  visible: boolean;
  transaction: Transaction;
  accounts: Account[];
  categories: Category[];
  onClose: () => void;
  onSaved: (updated: Transaction) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const [accountId, setAccountId] = useState(transaction.accountId);
  const [categoryId, setCategoryId] = useState<string | null>(transaction.categoryId);
  const [kind, setKind] = useState<"expense" | "income">(transaction.amountCents < 0 ? "expense" : "income");
  const [amount, setAmount] = useState((Math.abs(transaction.amountCents) / 100).toFixed(2).replace(".", ","));
  const [description, setDescription] = useState(transaction.description ?? "");
  const [notes, setNotes] = useState(transaction.notes ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleCategories = categories.filter((c) => c.type === kind);

  async function handleSave() {
    setIsSaving(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/transactions/${transaction.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          accountId,
          categoryId,
          kind,
          amount,
          description: description || null,
          notes: notes || null,
        }),
      });
      const account = accounts.find((a) => a.id === accountId);
      const category = categories.find((c) => c.id === categoryId);
      const amountCents = Math.round(parseFloat(amount.replace(",", ".")) * 100) * (kind === "expense" ? -1 : 1);
      onSaved({
        ...transaction,
        accountId,
        accountName: account?.name ?? transaction.accountName,
        categoryId,
        categoryName: category?.name ?? null,
        amountCents,
        description: description || null,
        notes: notes || null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ocorreu um erro.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <FormModal visible={visible} title="Editar transação" onClose={onClose} onSubmit={handleSave} isSubmitting={isSaving} error={error}>
      <Text style={styles.label}>Tipo</Text>
      <View style={styles.chipRow}>
        <Chip label="Despesa" selected={kind === "expense"} onPress={() => setKind("expense")} />
        <Chip label="Receita" selected={kind === "income"} onPress={() => setKind("income")} />
      </View>

      <Text style={styles.label}>Conta</Text>
      <View style={styles.chipWrap}>
        {accounts.map((a) => (
          <Chip key={a.id} label={a.name} selected={accountId === a.id} onPress={() => setAccountId(a.id)} />
        ))}
      </View>

      <Text style={styles.label}>Categoria</Text>
      <View style={styles.chipWrap}>
        {visibleCategories.map((c) => (
          <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
        ))}
      </View>

      <Text style={styles.label}>Valor</Text>
      <Input keyboardType="decimal-pad" value={amount} onChangeText={setAmount} style={styles.input} />

      <Text style={styles.label}>Descrição</Text>
      <Input value={description} onChangeText={setDescription} style={styles.input} />

      <Text style={styles.label}>Notas</Text>
      <Input value={notes} onChangeText={setNotes} multiline style={[styles.input, styles.notesInput]} />
    </FormModal>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxl },
    error: { color: colors.destructive, marginBottom: spacing.md, fontFamily: fontFamily.regular },
    heroSection: { alignItems: "center", marginBottom: spacing.xl, gap: spacing.sm },
    heroTitle: { fontFamily: fontFamily.semibold, fontSize: 17, color: colors.foreground, textAlign: "center", paddingHorizontal: spacing.xl },
    heroAmount: { fontFamily: fontFamily.bold, fontSize: 28 },
    infoCard: { padding: 0, overflow: "hidden", marginBottom: spacing.xl },
    infoRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    rowLast: { borderBottomWidth: 0 },
    infoLabel: { fontFamily: fontFamily.regular, fontSize: 13, color: colors.mutedForeground },
    infoValueWrap: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
    infoValue: { fontFamily: fontFamily.medium, fontSize: 14, color: colors.foreground },
    section: { marginBottom: spacing.xl },
    sectionHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.sm },
    sectionTitle: { fontFamily: fontFamily.semibold, fontSize: 13, color: colors.secondaryForeground },
    notesCard: {},
    notesText: { fontFamily: fontFamily.regular, fontSize: 14, color: colors.secondaryForeground, lineHeight: 20 },
    card: { padding: 0, overflow: "hidden" },
    splitRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.lg,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    splitLabel: { fontFamily: fontFamily.regular, fontSize: 14, color: colors.foreground },
    splitValue: { fontFamily: fontFamily.semibold, fontSize: 14, color: colors.foreground },
    emptyAttachments: { fontFamily: fontFamily.regular, fontSize: 13, color: colors.mutedForeground },
    attachmentGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
    attachmentTile: {
      width: 96,
      alignItems: "center",
      gap: spacing.xs,
      backgroundColor: colors.muted,
      borderRadius: radius.lg,
      padding: spacing.sm,
    },
    attachmentName: { fontFamily: fontFamily.regular, fontSize: 10, color: colors.secondaryForeground, maxWidth: 80 },
    actionsRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
    actionButton: { flex: 1 },
    chipRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
    chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.md },
    label: { fontFamily: fontFamily.semibold, fontSize: 12, color: colors.mutedForeground, marginBottom: spacing.xs },
    input: { marginBottom: spacing.md },
    notesInput: { minHeight: 72, textAlignVertical: "top", paddingTop: spacing.sm },
  });
}
