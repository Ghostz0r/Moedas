-- Tracks when a connection last successfully synced and how it was
-- triggered, so the UI can show "Última sincronização: ... · manual" next
-- to the sync button. 'auto' is a real value the schema already supports —
-- there's no scheduled/automatic sync mechanism yet, this just avoids a
-- second migration once one exists.
alter table bank_connections add column last_synced_at timestamptz;
alter table bank_connections add column last_sync_type text check (last_sync_type in ('manual', 'auto'));
