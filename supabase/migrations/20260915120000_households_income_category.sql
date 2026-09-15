-- Configurable "expected income" category for Planeamento (defaults to null,
-- meaning "use the Salário-by-name fallback" — see planeamento/page.tsx).
alter table households add column income_category_id uuid references categories(id) on delete set null;
