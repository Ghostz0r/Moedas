import { useCallback, useMemo, useState } from "react";
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Alert, Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../lib/apiClient";
import { formatAmountCents, formatDate } from "../lib/format";
import { useAutoOpenCreate } from "../lib/useAutoOpenCreate";
import type { Account, Category, Transaction, TransactionsPage } from "../api/types";
import type { TransacoesStackParamList } from "../navigation/TransacoesStackNavigator";
import { QuickAddTransactionSheet } from "../components/QuickAddTransactionSheet";
import { useTheme, useThemedStyles } from "../lib/ThemeContext";
import type { ThemeColors } from "../theme";
import { fontFamily, radius, spacing } from "../theme";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { ScreenHeader } from "../components/ui/ScreenHeader";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";
import { SearchBar } from "../components/ui/SearchBar";
import { Chip } from "../components/ui/Chip";
import { IconBadge } from "../components/ui/IconBadge";
import { SwipeableRow } from "../components/ui/SwipeableRow";

const PAGE_SIZE = 60;
type TypeFilter = "all" | "expense" | "income";

function dateGroupLabel(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today.getTime() - date.getTime()) / 86_400_000);
  if (diffDays === 0) return "Hoje";
  if (diffDays === 1) return "Ontem";
  if (diffDays > 1 && diffDays <= 7) return "Esta semana";
  if (diffDays > 7 && diffDays <= 14) return "Semana passada";
  return "Anteriores";
}

const GROUP_ORDER = ["Hoje", "Ontem", "Esta semana", "Semana passada", "Anteriores"];

export function TransacoesScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<TransacoesStackParamList, "TransacoesList">>();
  const route = useRoute<RouteProp<TransacoesStackParamList, "TransacoesList">>();

  const [transactions, setTransactions] = useState<Transaction[] | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [accountFilter, setAccountFilter] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");

  useAutoOpenCreate(route.params?.openCreate, setIsSheetOpen, navigation);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [txPage, accountsList, categoriesList] = await Promise.all([
        apiFetch<TransactionsPage>(`/api/v1/transactions?pageSize=${PAGE_SIZE}`),
        apiFetch<Account[]>("/api/v1/accounts"),
        apiFetch<Category[]>("/api/v1/categories"),
      ]);
      setTransactions(txPage.items);
      setAccounts(accountsList);
      setCategories(categoriesList);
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

  function handleDelete(tx: Transaction) {
    Alert.alert(
      "Eliminar transação",
      `Eliminar "${tx.description || tx.categoryName || "esta transação"}"? Esta ação não pode ser desfeita.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              await apiFetch(`/api/v1/transactions/${tx.id}`, { method: "DELETE" });
              load();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Ocorreu um erro.");
            }
          },
        },
      ],
    );
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (transactions ?? []).filter((tx) => {
      if (accountFilter && tx.accountId !== accountFilter) return false;
      if (typeFilter === "expense" && tx.amountCents >= 0) return false;
      if (typeFilter === "income" && tx.amountCents < 0) return false;
      if (q) {
        const haystack = `${tx.description ?? ""} ${tx.categoryName ?? ""} ${tx.accountName}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, query, accountFilter, typeFilter]);

  const sections = useMemo(() => {
    const groups = new Map<string, Transaction[]>();
    for (const tx of filtered) {
      const label = dateGroupLabel(tx.date);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label)!.push(tx);
    }
    return GROUP_ORDER.filter((label) => groups.has(label)).map((label) => ({ title: label, data: groups.get(label)! }));
  }, [filtered]);

  if (!transactions && !error) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Transações" />
        <SkeletonList rows={6} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ScreenHeader title="Transações" />
        <Button size="sm" onPress={() => setIsSheetOpen(true)} disabled={accounts.length === 0}>
          + Nova
        </Button>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.filtersBlock}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Pesquisar transações" />
        <View style={styles.chipRow}>
          <Chip label="Todas" selected={typeFilter === "all"} onPress={() => setTypeFilter("all")} />
          <Chip label="Despesas" selected={typeFilter === "expense"} onPress={() => setTypeFilter("expense")} />
          <Chip label="Receitas" selected={typeFilter === "income"} onPress={() => setTypeFilter("income")} />
        </View>
        {accounts.length > 1 && (
          <View style={styles.chipRow}>
            <Chip label="Todas as contas" selected={accountFilter === null} onPress={() => setAccountFilter(null)} />
            {accounts.map((a) => (
              <Chip key={a.id} label={a.name} selected={accountFilter === a.id} onPress={() => setAccountFilter(a.id)} />
            ))}
          </View>
        )}
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(tx) => tx.id}
        contentContainerStyle={styles.listContent}
        stickySectionHeadersEnabled={false}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={
          <EmptyState
            icon="receipt-outline"
            text={query || accountFilter || typeFilter !== "all" ? "Nenhuma transação corresponde aos filtros." : "Ainda não há transações."}
          />
        }
        renderSectionHeader={({ section }) => <Text style={styles.sectionTitle}>{section.title}</Text>}
        renderItem={({ item }) => (
          <SwipeableRow
            actions={[{ key: "delete", label: "Eliminar", icon: "trash", color: colors.destructive, onPress: () => handleDelete(item) }]}
          >
            <Pressable onPress={() => navigation.navigate("TransactionDetails", { transaction: item })}>
              <Card style={styles.row}>
                <IconBadge categoryName={item.categoryName} kind={item.amountCents >= 0 ? "income" : "expense"} />
                <View style={styles.rowMain}>
                  <Text style={styles.rowLabel} numberOfLines={1}>
                    {item.description || item.categoryName || "Sem descrição"}
                  </Text>
                  <Text style={styles.rowSubLabel} numberOfLines={1}>
                    {formatDate(item.date)} · {item.accountName}
                    {item.categoryName ? ` · ${item.categoryName}` : ""}
                  </Text>
                </View>
                <Text style={[styles.rowValue, item.amountCents >= 0 && styles.rowValuePositive]}>
                  {item.amountCents < 0 ? "" : "+"}
                  {formatAmountCents(item.amountCents)}
                </Text>
              </Card>
            </Pressable>
          </SwipeableRow>
        )}
      />

      <QuickAddTransactionSheet
        visible={isSheetOpen}
        accounts={accounts}
        categories={categories}
        onClose={() => setIsSheetOpen(false)}
        onCreated={() => {
          setIsSheetOpen(false);
          load();
        }}
      />
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    error: { color: colors.destructive, marginBottom: spacing.sm, fontFamily: fontFamily.regular },
    filtersBlock: { gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.sm },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
    listContent: { paddingBottom: spacing.xxl },
    sectionTitle: {
      fontFamily: fontFamily.semibold,
      fontSize: 12,
      color: colors.mutedForeground,
      textTransform: "uppercase",
      letterSpacing: 0.3,
      marginTop: spacing.md,
      marginBottom: spacing.sm,
    },
    row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, marginBottom: spacing.sm, borderRadius: radius.xl },
    rowMain: { flex: 1, minWidth: 0 },
    rowLabel: { fontFamily: fontFamily.medium, fontSize: 15, color: colors.foreground },
    rowSubLabel: { fontFamily: fontFamily.regular, fontSize: 12, color: colors.mutedForeground, marginTop: 2 },
    rowValue: { fontFamily: fontFamily.semibold, fontSize: 15, color: colors.foreground },
    rowValuePositive: { color: colors.success },
  });
}
