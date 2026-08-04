-- Every "balance" display in the app (dashboard hero, /contas, balance
-- trend chart) was computed as a pure SUM(transactions.amount_cents) for
-- the account, with no anchor point. That's fine for an account whose full
-- history is in the app, but Enable Banking sync only pulls a rolling
-- 90-day window (and CSV imports are often partial too) — the sum then
-- represents the net change over whatever window happens to be on file,
-- not the actual current balance, and can easily land negative for an
-- account that's genuinely positive.
--
-- opening_balance_cents anchors it: "the balance immediately before the
-- earliest transaction currently on file for this account." Every balance
-- display becomes opening_balance_cents + SUM(transactions), and it's
-- reconciled (recomputed from a known-good real balance minus the current
-- transaction sum) after every Enable Banking sync and optionally after a
-- CSV import that includes a running-balance column.
alter table accounts
  add column opening_balance_cents bigint not null default 0;
