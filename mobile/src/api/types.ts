// Hand-duplicated from the API's actual response shapes (src/server/services/*
// and src/app/api/v1/**/route.ts in the main project) — no shared workspace
// package per the api-mobile plan (avoids symlink-based workspace resolution
// on top of an already-fragile WSL/Windows/OneDrive Node setup, for the sake
// of sharing a handful of types). Revisit only if this duplication becomes a
// real tax as the API surface grows.

export type Me = {
  householdId: string;
  householdName: string;
  incomeCategoryId: string | null;
  role: "owner" | "member";
  userId: string;
  email: string;
};

export type Account = {
  id: string;
  name: string;
  type: string;
  currency: string;
  source: string;
  balanceCents: number;
  sortOrder: number;
  bankConnectionStatus: string | null;
  lastSyncedAt: string | null;
};

export type Category = {
  id: string;
  name: string;
  type: "income" | "expense";
  parentId: string | null;
};

export type TransactionSplit = { categoryId: string; amountCents: number; categoryName: string | null };

export type Transaction = {
  id: string;
  date: string;
  amountCents: number;
  description: string | null;
  notes: string | null;
  accountId: string;
  accountName: string;
  categoryId: string | null;
  categoryName: string | null;
  source: string;
  splits: TransactionSplit[];
};

export type Attachment = {
  id: string;
  transactionId: string;
  storagePath: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
};

export type TransactionsPage = {
  items: Transaction[];
  page: number;
  pageSize: number;
  total: number;
};

export type DashboardSummary = {
  month: string;
  netWorthCents: number;
  incomeCents: number;
  expenseCents: number;
  topCategories: { name: string; amountCents: number }[];
};

export type Insight = {
  id: string;
  tone: "positive" | "negative" | "neutral";
  icon: string;
  text: string;
  magnitudeCents: number;
};

export type FullDashboard = {
  month: string;
  monthLabel: string;
  isCurrentMonth: boolean;
  netWorthCents: number;
  netWorthDeltaPct: number | null;
  thisMonth: { incomeCents: number; expensesCents: number };
  lastMonth: { incomeCents: number; expensesCents: number };
  accounts: { id: string; name: string; balanceCents: number }[];
  categorySpend: { label: string; valueCents: number }[];
  flows12mo: { key: string; label: string; incomeCents: number; expensesCents: number }[];
  balancePoints: { key: string; label: string; valueCents: number }[];
  categoryTrendTop5: { categories: string[]; months: { key: string; label: string; values: Record<string, number> }[] };
  upcomingBills: { key: string; description: string; averageAmountCents: number; nextDate: string }[];
  insights: Insight[];
};

export type Member = {
  userId: string;
  role: "owner" | "member";
  email: string;
  createdAt: string;
};

export type PendingInvite = {
  id: string;
  email: string;
  expiresAt: string;
};

export type CategoryRule = {
  id: string;
  pattern: string;
  matchType: "contains" | "starts_with" | "equals";
  categoryId: string;
  categoryName: string | null;
};

export type BudgetStatus = {
  id: string;
  categoryId: string;
  categoryName: string;
  budgetCents: number;
  spentCents: number;
  rollover: boolean;
};

// Mirrors src/server/services/planning.ts's PlanningData — the single
// bundle powering both the "Acompanhar" and "Planear" tabs, from GET
// /api/v1/planning?month=YYYY-MM. Kept in exact field-for-field sync with
// that service's return type (hand-duplicated, per this file's own header
// note on why there's no shared workspace package).
export type PlanningExistingBudget = { categoryId: string; month: string; amountCents: number; rollover: boolean };

export type PlanningTimelineMonth = {
  param: string;
  shortLabel: string;
  isCurrent: boolean;
  totalCents: number | null;
};

export type PlanningTrackingRow = {
  categoryId: string;
  categoryName: string;
  amountPlannedCents: number;
  rollover: boolean;
  spentCents: number;
  carryCents: number;
  forecastCents: number | null;
};

export type RecurringCandidate = {
  key: string;
  description: string;
  categoryName: string | null;
  averageAmountCents: number;
  lastAmountCents: number;
  occurrences: number;
  lastDate: string;
};

export type PlanningData = {
  month: string;
  previousMonth: string;
  isCurrentMonth: boolean;
  categories: { id: string; name: string }[];
  existingBudgets: PlanningExistingBudget[];
  referenceExpenseAverages: Record<string, number>;
  expectedIncomeCents: number;
  previousExpectedIncomeCents: number;
  committedExpenseTotals: Record<string, number>;
  timeline: PlanningTimelineMonth[];
  tracking: PlanningTrackingRow[];
  recurring: RecurringCandidate[];
};

export type Goal = {
  id: string;
  name: string;
  targetAmountCents: number;
  currentAmountCents: number;
  targetDate: string | null;
};

export type PersonalDebt = {
  id: string;
  counterparty: string;
  direction: "devemos" | "devem_nos";
  principalCents: number;
  balanceCents: number;
  interestRateBps: number;
  minimumPaymentCents: number;
  notes: string | null;
  settledAt: string | null;
};
