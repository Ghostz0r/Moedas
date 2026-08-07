-- Receipt/photo attachments on a transaction (mobile Transaction Details
-- screen). The file itself lives in a private Storage bucket, keyed by
-- {household_id}/{transaction_id}/{filename} — this table is just the
-- metadata row + RLS-checkable pointer to it. Uploads happen directly from
-- the authenticated client (mobile has its own Supabase session already;
-- no signed-URL minting needed) since the storage RLS policies below grant
-- the same household-membership access as every other table.
create table transaction_attachments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  transaction_id uuid not null references transactions(id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  content_type text not null,
  size_bytes bigint not null,
  created_at timestamptz not null default now()
);

alter table transaction_attachments enable row level security;

create policy "transaction_attachments_all" on transaction_attachments
  for all using (is_household_member(household_id)) with check (is_household_member(household_id));

insert into storage.buckets (id, name, public)
values ('transaction-attachments', 'transaction-attachments', false)
on conflict (id) do nothing;

-- Path convention {household_id}/{transaction_id}/{filename} — the first
-- path segment is the household id, checked against the same
-- is_household_member() every other table's RLS uses.
create policy "transaction_attachments_storage_select" on storage.objects
  for select using (
    bucket_id = 'transaction-attachments'
    and is_household_member(((storage.foldername(name))[1])::uuid)
  );

create policy "transaction_attachments_storage_insert" on storage.objects
  for insert with check (
    bucket_id = 'transaction-attachments'
    and is_household_member(((storage.foldername(name))[1])::uuid)
  );

create policy "transaction_attachments_storage_delete" on storage.objects
  for delete using (
    bucket_id = 'transaction-attachments'
    and is_household_member(((storage.foldername(name))[1])::uuid)
  );
