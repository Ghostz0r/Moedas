// One-off script: seeds ~12 months of realistic PT-PT transactions into the
// caller's household for dashboard/chart testing. Every row's raw_description
// starts with SEED_TAG so it can be bulk-deleted later (see bottom of file).
import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
dotenv.config({ path: ".env" });

const SEED_TAG = "[seed:demo-2026]";

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const email = process.argv[2];
if (!email) {
  console.error("usage: node scripts/seed-fake-data.mjs <email>");
  process.exit(1);
}

function rnd(min, max) {
  return Math.round(min + Math.random() * (max - min));
}
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
function isoDate(year, month, day) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// --- resolve household -----------------------------------------------------
const { data: usersPage, error: usersErr } = await supabase.auth.admin.listUsers({ perPage: 200 });
if (usersErr) throw usersErr;
const user = usersPage.users.find((u) => u.email === email);
if (!user) throw new Error(`no auth user for ${email}`);

const { data: membership, error: memErr } = await supabase
  .from("household_members")
  .select("household_id")
  .eq("user_id", user.id)
  .single();
if (memErr) throw memErr;
const householdId = membership.household_id;

const { data: categories, error: catErr } = await supabase
  .from("categories")
  .select("id, name")
  .eq("household_id", householdId);
if (catErr) throw catErr;
const cat = Object.fromEntries(categories.map((c) => [c.name, c.id]));

// --- accounts ----------------------------------------------------------------
const { data: existingAccounts } = await supabase
  .from("accounts")
  .select("id, name")
  .eq("household_id", householdId);

async function ensureAccount(name, type) {
  const found = existingAccounts?.find((a) => a.name === name);
  if (found) return found.id;
  const { data, error } = await supabase
    .from("accounts")
    .insert({ household_id: householdId, name, type, currency: "EUR", source: "manual" })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

const checkingId = await ensureAccount("Conta à Ordem", "checking");
const savingsId = await ensureAccount("Poupança", "savings");

// --- generate 12 months of transactions --------------------------------------
const rows = [];
function addTx(accountId, date, amountCents, categoryName, description) {
  rows.push({
    household_id: householdId,
    account_id: accountId,
    category_id: categoryName ? (cat[categoryName] ?? null) : null,
    date,
    amount_cents: amountCents,
    currency: "EUR",
    description,
    raw_description: `${SEED_TAG} ${description}`,
    source: "manual",
  });
}

const now = new Date();
const months = [];
for (let i = 11; i >= 0; i--) {
  const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
  months.push({ year: d.getFullYear(), month: d.getMonth() + 1 });
}

const GROCERY_DESCS = ["Continente", "Pingo Doce", "Lidl", "Mercadona", "Auchan"];
const RESTAURANT_DESCS = ["Restaurante O Prato", "Café Central", "Pizzaria Bella", "Cervejaria do Bairro"];
const FUEL_DESCS = ["Galp", "BP", "Repsol"];
const SHOP_DESCS = ["Worten", "Zara", "Decathlon", "IKEA", "Fnac"];

for (const { year, month } of months) {
  const daysInMonth = new Date(year, month, 0).getDate();

  // Income
  addTx(checkingId, isoDate(year, month, 1), rnd(190000, 215000), "Salário", "Ordenado");
  if (Math.random() < 0.15) {
    addTx(checkingId, isoDate(year, month, rnd(10, 25)), rnd(3000, 12000), "Outros Rendimentos", "Reembolso");
  }

  // Fixed costs
  addTx(checkingId, isoDate(year, month, 5), -rnd(75000, 92000), "Habitação", "Renda");
  addTx(checkingId, isoDate(year, month, 8), -1299, "Subscrições", "Netflix");
  addTx(checkingId, isoDate(year, month, 8), -999, "Subscrições", "Spotify");
  addTx(checkingId, isoDate(year, month, 3), -3490, "Subscrições", "Ginásio Fitness Hut");

  // Groceries — several a month
  for (let i = 0; i < rnd(8, 12); i++) {
    addTx(
      checkingId,
      isoDate(year, month, rnd(1, daysInMonth)),
      -rnd(1200, 5800),
      "Alimentação",
      pick(GROCERY_DESCS),
    );
  }

  // Transport
  for (let i = 0; i < rnd(3, 5); i++) {
    addTx(checkingId, isoDate(year, month, rnd(1, daysInMonth)), -rnd(3500, 7000), "Transporte", pick(FUEL_DESCS));
  }
  if (Math.random() < 0.4) {
    addTx(checkingId, isoDate(year, month, rnd(1, daysInMonth)), -4000, "Transporte", "Passe mensal");
  }

  // Health (occasional)
  if (Math.random() < 0.35) {
    addTx(checkingId, isoDate(year, month, rnd(1, daysInMonth)), -rnd(1500, 8000), "Saúde", "Farmácia");
  }

  // Education (rare)
  if (Math.random() < 0.15) {
    addTx(checkingId, isoDate(year, month, rnd(1, daysInMonth)), -rnd(3000, 15000), "Educação", "Curso online");
  }

  // Leisure — more in summer (Jun-Aug) and December
  const leisureBoost = [6, 7, 8, 12].includes(month) ? 2 : 0;
  for (let i = 0; i < rnd(3, 5) + leisureBoost; i++) {
    addTx(
      checkingId,
      isoDate(year, month, rnd(1, daysInMonth)),
      -rnd(1200, 5500),
      "Lazer",
      pick(RESTAURANT_DESCS),
    );
  }

  // Shopping
  for (let i = 0; i < rnd(2, 4); i++) {
    addTx(checkingId, isoDate(year, month, rnd(1, daysInMonth)), -rnd(2000, 12000), "Compras", pick(SHOP_DESCS));
  }

  // Misc
  if (Math.random() < 0.3) {
    addTx(checkingId, isoDate(year, month, rnd(1, daysInMonth)), -rnd(1000, 5000), "Outras Despesas", "Diversos");
  }

  // Savings account grows on its own (interest/contributions) — modeled as
  // income on that account rather than an expense on checking, so it doesn't
  // pollute "gastos por categoria" with a fake spending category.
  addTx(savingsId, isoDate(year, month, 6), rnd(15000, 30000), "Outros Rendimentos", "Reforço de poupança");
}

// --- insert -------------------------------------------------------------------
const CHUNK = 200;
let inserted = 0;
for (let i = 0; i < rows.length; i += CHUNK) {
  const chunk = rows.slice(i, i + CHUNK);
  const { error } = await supabase.from("transactions").insert(chunk);
  if (error) throw error;
  inserted += chunk.length;
}

console.log(JSON.stringify({ householdId, checkingId, savingsId, transactionsInserted: inserted, seedTag: SEED_TAG }, null, 2));

// --- to remove later, run in the Supabase SQL editor: -------------------------
// delete from transactions where raw_description like '[seed:demo-2026]%';
// delete from accounts where household_id = '<householdId>' and name in ('Conta à Ordem', 'Poupança') and not exists (select 1 from transactions where transactions.account_id = accounts.id);
