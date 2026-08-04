-- Replace the preset-days sync window with an actual custom date range.
-- sync_history_days (added minutes ago in 20260804140000, no real data
-- depends on it yet) is dropped in favor of two nullable dates that only
-- need to survive the initial connect's OAuth redirect round-trip —
-- "pending_" because they're one-shot (read once in the callback, not a
-- persistent setting), unlike the days-based default they replace.
alter table bank_connections drop column if exists sync_history_days;
alter table bank_connections add column pending_sync_date_from date;
alter table bank_connections add column pending_sync_date_to date;
