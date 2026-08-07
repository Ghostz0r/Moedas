-- User-controlled display order for the mobile Accounts screen's
-- drag-to-reorder. Defaults to 0 for every existing row (falls back to
-- created_at as the tiebreaker in listAccountsWithBalances, so nothing
-- visibly reorders until a user actually drags something).
alter table accounts add column sort_order integer not null default 0;
