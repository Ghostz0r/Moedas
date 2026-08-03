-- The original dedupe index was PARTIAL (`where external_transaction_id is
-- not null`), which Postgres cannot use as an ON CONFLICT arbiter unless the
-- conflict clause repeats the same WHERE predicate — something Supabase's
-- `.upsert({ onConflict: "account_id,external_transaction_id" })` has no way
-- to express. Every upsert against this target (CSV import, Enable Banking
-- sync) has been failing with 42P10 "there is no unique or exclusion
-- constraint matching the ON CONFLICT specification" since this table was
-- created — silently in the sync path (error was never checked), as a
-- visible "Não foi possível importar as transações." in the CSV import path.
--
-- A plain (non-partial) UNIQUE constraint gives the identical dedup
-- behavior: SQL treats every NULL as distinct from every other NULL in a
-- unique constraint, so manual entries (external_transaction_id is null)
-- were never actually relying on the partial WHERE clause to avoid
-- colliding with each other — a full constraint is both correct and usable
-- as an ON CONFLICT target.
drop index if exists transactions_external_dedupe;

alter table transactions
  add constraint transactions_external_dedupe unique (account_id, external_transaction_id);
