import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireHousehold } from "@/lib/household";
import { formatDate } from "@/lib/format";

// PT-PT/Excel-friendly CSV: ";" delimiter (since "," is the decimal
// separator in this locale) and "," for the amount column.
function csvEscape(value: string): string {
  if (/[";\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function amountToLocaleString(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export async function GET(request: NextRequest) {
  const current = await requireHousehold();
  const supabase = await createClient();
  const { searchParams } = request.nextUrl;

  let query = supabase
    .from("transactions")
    .select(
      "date, amount_cents, description, accounts(name), categories(name), transaction_splits(categories(name))",
    )
    .eq("household_id", current.householdId);

  const q = searchParams.get("q");
  const conta = searchParams.get("conta");
  const categoria = searchParams.get("categoria");
  const tipo = searchParams.get("tipo");
  const de = searchParams.get("de");
  const ate = searchParams.get("ate");

  if (q) query = query.ilike("description", `%${q}%`);
  if (conta) query = query.eq("account_id", conta);
  if (categoria) query = query.eq("category_id", categoria);
  if (tipo === "despesa") query = query.lt("amount_cents", 0);
  if (tipo === "receita") query = query.gte("amount_cents", 0);
  if (de) query = query.gte("date", de);
  if (ate) query = query.lte("date", ate);

  const { data: transactions, error } = await query.order("date", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "Não foi possível exportar as transações." }, { status: 500 });
  }

  const rows = [["Data", "Descrição", "Categoria", "Conta", "Montante (EUR)"]];
  for (const tx of transactions ?? []) {
    const account = tx.accounts as unknown as { name: string } | null;
    const category = tx.categories as unknown as { name: string } | null;
    const splits = tx.transaction_splits as unknown as { categories: { name: string } | null }[] | null;
    const categoryLabel = splits?.length
      ? splits.map((s) => s.categories?.name ?? "—").join(", ")
      : (category?.name ?? "");

    rows.push([
      formatDate(tx.date),
      tx.description ?? "",
      categoryLabel,
      account?.name ?? "",
      amountToLocaleString(tx.amount_cents),
    ]);
  }

  const csv = "﻿" + rows.map((row) => row.map((cell) => csvEscape(cell)).join(";")).join("\r\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="transacoes-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
