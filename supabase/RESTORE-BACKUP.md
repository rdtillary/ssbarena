# Restoring a nightly backup

Backups: private bucket (R2_BUCKET on Render, Backblaze B2), files
`backups/daily/db-<DD>.json.gz` (last ~31 days) and `backups/monthly/db-<YYYY-MM>.json.gz`.
Each run is listed in `select * from backup_runs order by id desc;`.

1. Download the file from the Backblaze web console (Buckets > Browse files > backups).
2. `gunzip db-21.json.gz` gives `{"created": "...", "tables": {"public.profiles": [rows...], ...}}`.
3. Restore one table (example, with psql and the database connection string from Supabase >
   Connect):
   ```sql
   -- rows of one table from the backup, as JSON
   insert into public.profiles select * from json_populate_recordset(null::public.profiles, '<json array>'::json)
   on conflict (id) do nothing;
   ```
   For many rows, a short script (Python/Node) that reads the file and inserts each table with
   the service-role key works too. Restore `auth.users` and `auth.identities` before public
   tables that reference users.
