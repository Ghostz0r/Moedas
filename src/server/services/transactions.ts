import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseAmountToCents } from "@/lib/format";
import { ServiceError } from "@/server/http";

export type ServiceContext = { supabase: SupabaseClient; householdId: string };

export type TransactionSplit = { categoryId: string; amountCents: number; categoryName: string | null };

export type TransactionRow = {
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

export const SORTABLE_COLUMNS = ["date", "description", "amount_cents"] as const;
export type SortColumn = (typeof SORTABLE_COLUMNS)[number];

export type ListTransactionsFilters = {
  accountId?: string;
  categoryId?: string;
  type?: "expense" | "income";
  from?: string;
  to?: string;
  q?: string;
  page?: number;
  pageSize?: number;
  sort?: SortColumn;
  ascending?: boolean;
};

function mapTransactionRow(row: {
  id: string;
  date: string;
  amount_cents: number;
  description: string | null;
  account_id: string;
  category_id: string | null;
  source: string;
  accounts: { name: string } | { name: string }[] | null;
  categories: { name: string } | { name: string }[] | null;
  transaction_splits:
    | { category_id: string; amount_cents: number; categories: { name: string } | { name: string }[] | null }[]
    | null;
}): TransactionRow {
  const account = Array.isArray(row.accounts) ? row.accounts[0] : row.accounts;
  const category = Array.isArray(row.categories) ? row.categories[0] : row.categories;
  return {
    id: row.id,
    date: row.date,
    amountCents: row.amount_cents,
    description: row.description,
    accountId: row.account_id,
    accountName: account?.name ?? "",
    categoryId: row.category_id,
    categoryName: category?.name ?? null,
    source: row.source,
    splits: (row.transaction_splits ?? []).map((s) => {
      const splitCategory = Array.isArray(s.categories) ? s.categories[0] : s.categories;
      return { categoryId: s.category_id, amountCents: s.amount_cents, categoryName: splitCategory?.name ?? null };
    }),
  };
}

export async function listTransactions(ctx: ServiceContext, filters: ListTransactionsFilters) {
  const page = filters.page && filters.page > 0 ? filters.page : 1;
  const pageSize = filters.pageSize && filters.pageSize > 0 && filters.pageSize <= 100 ? filters.pageSize : 25;
  const rangeFrom = (page - 1) * pageSize;
  const rangeTo = rangeFrom + pageSize - 1;
  const sortColumn: SortColumn = filters.sort && SORTABLE_COLUMNS.includes(filters.sort) ? filters.sort : "date";

  let query = ctx.supabase
    .from("transactions")
    .select(
      "id, date, amount_cents, description, account_id, category_id, source, accounts(name), categories(name), transaction_splits(category_id, amount_cents, categories(name))",
      { count: "exact" },
    )
    .eq("household_id", ctx.householdId);

  if (filters.accountId) query = query.eq("account_id", filters.accountId);
  if (filters.categoryId) query = query.eq("category_id", filters.categoryId);
  if (filters.type === "expense") query = query.lt("amount_cents", 0);
  if (filters.type === "income") query = query.gte("amount_cents", 0);
  if (filters.from) query = query.gte("date", filters.from);
  if (filters.to) query = query.lte("date", filters.to);
  if (filters.q) query = query.ilike("description", `%${filters.q}%`);

  const { data, error, count } = await query
    .order(sortColumn, { ascending: filters.ascending ?? false })
    .range(rangeFrom, rangeTo);

  if (error) {
    throw new ServiceError("Não foi possível obter as transações.", 500);
  }

  return {
    items: (data ?? []).map(mapTransactionRow),
    page,
    pageSize,
    total: count ?? 0,
  };
}

export type CreateTransactionInput = {
  accountId: string;
  categoryId?: string | null;
  date: string;
  kind: "expense" | "income";
  amount: string;
  description?: string | null;
};

export async function createTransaction(ctx: ServiceContext, input: CreateTransactionInput) {
  if (!input.accountId || !input.date || !input.amount) {
    throw new ServiceError("Preencha conta, data e valor.", 400);
  }

  let amountCents: number;
  try {
    amountCents = parseAmountToCents(input.amount);
  } catch {
    throw new ServiceError("Valor inválido. Use o formato 0,00.", 400);
  }

  if (amountCents <= 0) {
    throw new ServiceError("O valor deve ser positivo.", 400);
  }

  if (input.kind === "expense") {
    amountCents = -amountCents;
  }

  const { data, error } = await ctx.supabase
    .from("transactions")
    .insert({
      household_id: ctx.householdId,
      account_id: input.accountId,
      category_id: input.categoryId ?? null,
      date: input.date,
      amount_cents: amountCents,
      description: input.description?.trim() || null,
      source: "manual",
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new ServiceError("Não foi possível registar a transação.", 500);
  }

  return data;
}

export async function updateTransactionCategory(
  ctx: ServiceContext,
  transactionId: string,
  categoryId: string | null,
) {
  if (!transactionId) {
    throw new ServiceError("Transação em falta.", 400);
  }

  const { error } = await ctx.supabase
    .from("transactions")
    .update({ category_id: categoryId })
    .eq("id", transactionId)
    .eq("household_id", ctx.householdId);

  if (error) {
    throw new ServiceError("Não foi possível atualizar a categoria.", 500);
  }

  return { id: transactionId };
}

export async function deleteTransaction(ctx: ServiceContext, transactionId: string) {
  if (!transactionId) {
    throw new ServiceError("Transação em falta.", 400);
  }

  const { error } = await ctx.supabase
    .from("transactions")
    .delete()
    .eq("id", transactionId)
    .eq("household_id", ctx.householdId);

  if (error) {
    throw new ServiceError("Não foi possível eliminar a transação.", 500);
  }

  return { id: transactionId };
}
