-- Free-text notes on a transaction, for the mobile app's Transaction
-- Details screen. Nullable, never populated by CSV import/Enable Banking
-- sync — user-entered only.
alter table transactions add column notes text;
