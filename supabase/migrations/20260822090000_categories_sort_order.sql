-- User-controlled display order for Planeamento's drag-to-reorder category
-- cards. Defaults to 0 for every existing row (falls back to name as the
-- tiebreaker wherever categories are listed, so nothing visibly reorders
-- until a user actually drags something) — same shape as the mobile
-- Accounts screen's accounts.sort_order from earlier this session.
alter table categories add column sort_order integer not null default 0;
