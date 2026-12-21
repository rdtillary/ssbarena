import zlib from 'zlib';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { putObject } from '@/lib/r2';

/**
 * Nightly database backup (free): every public table plus auth.users and auth.identities as
 * JSON, gzipped, saved in the PRIVATE recordings bucket (Backblaze B2):
 *   backups/daily/db-<day of month>.json.gz   (overwritten each month: the last ~31 days)
 *   backups/monthly/db-<YYYY-MM>.json.gz       (made on the 1st, kept)
 * Runs are logged in public.backup_runs. Restore: see supabase/RESTORE-BACKUP.md.
 */
export async function runBackup(): Promise<{ file: string; bytes: number; tables: number; rows: number }> {
  const admin = createAdminSupabase();
  const { data: run } = await admin.from('backup_runs').insert({ status: 'running' }).select('id').single();
  try {
    const { data: list, error } = await admin.rpc('backup_table_list');
    if (error) throw new Error(`table list: ${error.message}`);
    const tables = (list || []) as { schema_name: string; table_name: string }[];
    const parts: Buffer[] = [Buffer.from(`{"created":"${new Date().toISOString()}","tables":{`)];
    let rows = 0;
    for (let i = 0; i < tables.length; i++) {
      const t = tables[i];
      const { data, error: e } = await admin.rpc('backup_table_json', { p_schema: t.schema_name, p_table: t.table_name });
      if (e) throw new Error(`${t.schema_name}.${t.table_name}: ${e.message}`);
      rows += Array.isArray(data) ? data.length : 0;
      parts.push(Buffer.from(`${i ? ',' : ''}${JSON.stringify(`${t.schema_name}.${t.table_name}`)}:${JSON.stringify(data ?? [])}`));
    }
    parts.push(Buffer.from('}}'));
    const gz = zlib.gzipSync(Buffer.concat(parts), { level: 9 });

    const ist = new Date(Date.now() + 5.5 * 3600_000);
    const dd = String(ist.getUTCDate()).padStart(2, '0');
    const file = `backups/daily/db-${dd}.json.gz`;
    await putObject(file, gz, 'application/gzip');
    if (dd === '01') await putObject(`backups/monthly/db-${ist.toISOString().slice(0, 7)}.json.gz`, gz, 'application/gzip');

    const out = { file, bytes: gz.length, tables: tables.length, rows };
    if (run) await admin.from('backup_runs').update({ status: 'ok', finished_at: new Date().toISOString(), ...out }).eq('id', run.id);
    return out;
  } catch (e: any) {
    console.error('backup failed', e);
    if (run) await admin.from('backup_runs').update({ status: 'failed', finished_at: new Date().toISOString(), error: String(e?.message || e).slice(0, 500) }).eq('id', run.id);
    throw e;
  }
}
