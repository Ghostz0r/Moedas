-- Lets the user choose how far back to pull transaction history when
-- connecting a new bank (the value must survive the OAuth redirect
-- round-trip to the bank and back, so it's stored here rather than passed
-- purely through form state) and remembers the most recently chosen value
-- as the default for future manual syncs.
alter table bank_connections
  add column sync_history_days integer not null default 90
  check (sync_history_days > 0 and sync_history_days <= 730);
