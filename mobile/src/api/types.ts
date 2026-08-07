// Hand-duplicated from the API's actual response shapes (src/server/services/*
// and src/app/api/v1/**/route.ts in the main project) — no shared workspace
// package per the api-mobile plan (avoids symlink-based workspace resolution
// on top of an already-fragile WSL/Windows/OneDrive Node setup, for the sake
// of sharing a handful of types). Revisit only if this duplication becomes a
// real tax as the API surface grows.

export type Me = {
  householdId: string;
  householdName: string;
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
  accountId: string;
  accountName: string;
  categoryId: string | null;
  categoryName: string | null;
  source: string;
  splits: TransactionSplit[];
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

export type BudgetStatus = {
  id: string;
  categoryId: string;
  categoryName: string;
  budgetCents: number;
  spentCents: number;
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
