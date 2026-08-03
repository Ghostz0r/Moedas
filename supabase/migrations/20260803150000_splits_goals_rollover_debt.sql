-- Budget rollover: unspent budget for a category can carry into next month
-- when enabled, instead of always resetting to zero.
alter table budgets add column rollover boolean not null default false;

-- ---------------------------------------------------------------------------
-- transaction splits: one transaction, multiple categories (e.g. a single
-- supermarket receipt that's part groceries, part household goods). When a
-- transaction has split rows, they take priority over its own category_id
-- for all category-based reporting; the split amounts must sum to the
-- transaction's amount_cents (enforced in the server action, not the DB).
-- ---------------------------------------------------------------------------
create table transaction_splits (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  transaction_id uuid not null references transactions(id) on delete cascade,
  category_id uuid not null references categories(id) on delete cascade,
  amount_cents bigint not null,
  created_at timestamptz not null default now()
);

create index transaction_splits_transaction_id_idx on transaction_splits (transaction_id);

alter table transaction_splits enable row level security;

create policy "transaction_splits_all" on transaction_splits
  for all using (is_household_member(household_id)) with check (is_household_member(household_id));

-- ---------------------------------------------------------------------------
-- savings goals: longer-horizon targets, distinct from monthly budgets.
-- Progress is a manually-tracked running total (add_contribution), not
-- linked to a specific account — a goal is often a portion of a shared
-- savings account also used for other things.
-- ---------------------------------------------------------------------------
create table savings_goals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  name text not null,
  target_amount_cents bigint not null,
  current_amount_cents bigint not null default 0,
  target_date date,
  created_at timestamptz not null default now()
);

alter table savings_goals enable row level security;

create policy "savings_goals_all" on savings_goals
  for all using (is_household_member(household_id)) with check (is_household_member(household_id));

-- ---------------------------------------------------------------------------
-- debt payoff: extend accounts with the fields a payoff planner needs, and
-- allow a dedicated 'loan' type distinct from 'credit_card' (a car loan
-- isn't revolving credit, but both carry balance/rate/minimum-payment).
-- Nullable — only debt-type accounts set these.
-- ---------------------------------------------------------------------------
alter table accounts drop constraint accounts_type_check;
alter table accounts add constraint accounts_type_check
  check (type in ('checking', 'savings', 'cash', 'credit_card', 'loan', 'other'));

alter table accounts add column interest_rate_bps integer;
alter table accounts add column minimum_payment_cents bigint;
