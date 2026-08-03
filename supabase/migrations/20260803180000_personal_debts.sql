-- Informal person-to-person debts (money borrowed from/lent to a friend or
-- family member) — distinct from `accounts`, which model real bank
-- accounts/cards with a transaction ledger. A personal debt has no
-- transaction history; its balance is a single mutable running total,
-- adjusted directly by recording payments (same pattern as savings_goals'
-- current_amount_cents).
create table personal_debts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  counterparty text not null,
  -- 'devemos': we owe them (feeds the payoff simulator alongside bank debt).
  -- 'devem_nos': they owe us (tracked as a receivable, not a payoff target).
  direction text not null check (direction in ('devemos', 'devem_nos')),
  principal_cents bigint not null,
  balance_cents bigint not null,
  interest_rate_bps integer not null default 0,
  minimum_payment_cents bigint not null default 0,
  notes text,
  settled_at timestamptz,
  created_at timestamptz not null default now()
);

alter table personal_debts enable row level security;

create policy "personal_debts_all" on personal_debts
  for all using (is_household_member(household_id)) with check (is_household_member(household_id));
