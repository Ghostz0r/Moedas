-- Auto-categorization rules: match a transaction's description against a
-- pattern to assign a category automatically on CSV import / bank sync,
-- so recurring merchants don't need re-categorizing by hand every time.
create table category_rules (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  category_id uuid not null references categories(id) on delete cascade,
  match_type text not null check (match_type in ('contains', 'starts_with', 'equals')),
  pattern text not null,
  created_at timestamptz not null default now()
);

alter table category_rules enable row level security;

create policy "category_rules_all" on category_rules
  for all using (is_household_member(household_id)) with check (is_household_member(household_id));
