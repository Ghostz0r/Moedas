-- Moedas initial schema: households, membership, accounts, transactions, budgets, bank sync, audit log.
-- All tables are household-scoped; RLS is the actual access boundary, not the app layer.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- households
-- ---------------------------------------------------------------------------
create table households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  unique (household_id, user_id)
);

create table household_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  email text not null,
  token uuid not null default gen_random_uuid(),
  role text not null default 'member' check (role in ('owner', 'member')),
  -- null only for the one-off bootstrap invite (scripts/bootstrap-owner.ts),
  -- which has no inviting user yet since the household doesn't exist.
  invited_by uuid references auth.users(id),
  expires_at timestamptz not null default (now() + interval '48 hours'),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------------
create table categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  name text not null,
  type text not null check (type in ('income', 'expense')),
  parent_id uuid references categories(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- bank connections (one row per Enable Banking consent/session)
-- ---------------------------------------------------------------------------
create table bank_connections (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  provider text not null default 'enablebanking',
  institution_id text not null,
  session_id text,
  status text not null default 'pending' check (status in ('pending', 'active', 'expired', 'revoked')),
  consent_expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- accounts
-- ---------------------------------------------------------------------------
create table accounts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  bank_connection_id uuid references bank_connections(id) on delete set null,
  name text not null,
  type text not null check (type in ('checking', 'savings', 'cash', 'credit_card', 'other')),
  currency text not null default 'EUR',
  source text not null check (source in ('manual', 'enablebanking')),
  external_account_id text,
  created_at timestamptz not null default now(),
  unique (household_id, external_account_id)
);

-- ---------------------------------------------------------------------------
-- import batches (CSV/OFX upload audit trail)
-- ---------------------------------------------------------------------------
create table import_batches (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  account_id uuid not null references accounts(id) on delete cascade,
  source text not null check (source in ('csv', 'ofx')),
  file_name text,
  imported_by uuid not null references auth.users(id),
  imported_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- transactions
-- amount_cents: integer cents, never floats, to avoid rounding drift on money.
-- ---------------------------------------------------------------------------
create table transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  account_id uuid not null references accounts(id) on delete cascade,
  category_id uuid references categories(id) on delete set null,
  date date not null,
  amount_cents bigint not null,
  currency text not null default 'EUR',
  description text,
  raw_description text,
  source text not null check (source in ('manual', 'import', 'sync')),
  external_transaction_id text,
  import_batch_id uuid references import_batches(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Dedup key for synced/imported transactions; manual entries have no external id.
create unique index transactions_external_dedupe
  on transactions (account_id, external_transaction_id)
  where external_transaction_id is not null;

-- ---------------------------------------------------------------------------
-- budgets
-- ---------------------------------------------------------------------------
create table budgets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  category_id uuid not null references categories(id) on delete cascade,
  month date not null,
  amount_planned_cents bigint not null,
  created_at timestamptz not null default now(),
  unique (household_id, category_id, month)
);

-- ---------------------------------------------------------------------------
-- audit log — written only by server-side (service role) actions.
-- ---------------------------------------------------------------------------
create table audit_log (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  actor_id uuid references auth.users(id),
  action text not null,
  target text,
  metadata jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- helper functions for RLS
-- ---------------------------------------------------------------------------
create or replace function is_household_member(hh_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from household_members
    where household_id = hh_id and user_id = auth.uid()
  );
$$;

create or replace function is_household_owner(hh_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from household_members
    where household_id = hh_id and user_id = auth.uid() and role = 'owner'
  );
$$;

-- ---------------------------------------------------------------------------
-- default PT-PT categories seeded on household creation
-- ---------------------------------------------------------------------------
create or replace function seed_default_categories()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into categories (household_id, name, type) values
    (new.id, 'Alimentação', 'expense'),
    (new.id, 'Habitação', 'expense'),
    (new.id, 'Transporte', 'expense'),
    (new.id, 'Saúde', 'expense'),
    (new.id, 'Educação', 'expense'),
    (new.id, 'Lazer', 'expense'),
    (new.id, 'Compras', 'expense'),
    (new.id, 'Subscrições', 'expense'),
    (new.id, 'Outras Despesas', 'expense'),
    (new.id, 'Salário', 'income'),
    (new.id, 'Outros Rendimentos', 'income');
  return new;
end;
$$;

create trigger households_seed_categories
  after insert on households
  for each row execute function seed_default_categories();

-- ---------------------------------------------------------------------------
-- RLS: enabled everywhere, default-deny. Only explicit policies below grant access.
-- ---------------------------------------------------------------------------
alter table households enable row level security;
alter table household_members enable row level security;
alter table household_invites enable row level security;
alter table categories enable row level security;
alter table bank_connections enable row level security;
alter table accounts enable row level security;
alter table import_batches enable row level security;
alter table transactions enable row level security;
alter table budgets enable row level security;
alter table audit_log enable row level security;

-- households: members can see their own household. Creation/deletion is service-role only
-- (there is no self-serve "create a household" flow — invite-only bootstrap).
create policy "households_select" on households
  for select using (is_household_member(id));

-- household_members: members can see who's in their household.
-- No client-side insert/update/delete policy — membership changes (invite acceptance,
-- owner removing someone) only happen via service-role server actions, by design.
create policy "household_members_select" on household_members
  for select using (is_household_member(household_id));

-- household_invites: only the owner can see pending invites for their household.
-- Insert/delete are service-role only (invite issuance calls the Supabase admin API).
create policy "household_invites_select" on household_invites
  for select using (is_household_owner(household_id));

-- Operational tables: any household member can read/write — this is a shared household
-- tool, both partners manage the same data. Only membership itself is owner-gated.
create policy "categories_all" on categories
  for all using (is_household_member(household_id)) with check (is_household_member(household_id));

create policy "bank_connections_all" on bank_connections
  for all using (is_household_member(household_id)) with check (is_household_member(household_id));

create policy "accounts_all" on accounts
  for all using (is_household_member(household_id)) with check (is_household_member(household_id));

create policy "import_batches_all" on import_batches
  for all using (is_household_member(household_id)) with check (is_household_member(household_id));

create policy "transactions_all" on transactions
  for all using (is_household_member(household_id)) with check (is_household_member(household_id));

create policy "budgets_all" on budgets
  for all using (is_household_member(household_id)) with check (is_household_member(household_id));

-- audit_log: members can read their household's log; writes are service-role only.
create policy "audit_log_select" on audit_log
  for select using (is_household_member(household_id));
