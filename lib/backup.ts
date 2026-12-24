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
/** One table as raw JSON text (not parsed, to keep memory low on the 512 MB server). */
async function tableJson(schema: string, table: string): Promise<string> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/backup_table_json`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_schema: schema, p_table: table }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`${schema}.${table}: ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`);
  return res.text();
}

export async function runBackup(): Promise<{ file: string; bytes: number; tables: number }> {
  const admin = createAdminSupabase();
  // A run cut off by a restart or deploy stays "running": mark it.
  await admin
    .from('backup_runs')
    .update({ status: 'interrupted', finished_at: new Date().toISOString() })
    .eq('status', 'running')
    .lt('started_at', new Date(Date.now() - 20 * 60_000).toISOString());
  const { data: run } = await admin.from('backup_runs').insert({ status: 'running' }).select('id').single();
  try {
    const { data: list, error } = await admin.rpc('backup_table_list');
    if (error) throw new Error(`table list: ${error.message}`);
    // The Telegram bot token stays out of the backup files.
    const tables = ((list || []) as { schema_name: string; table_name: string }[]).filter((t) => t.table_name !== 'telegram_config');

    const gzip = zlib.createGzip({ level: 9 });
    const out: Buffer[] = [];
    gzip.on('data', (c: Buffer) => out.push(c));
    const done = new Promise<void>((resolve, reject) => {
      gzip.on('end', resolve);
      gzip.on('error', reject);
    });
    gzip.write(`{"created":"${new Date().toISOString()}","tables":{`);
    for (let i = 0; i < tables.length; i++) {
      const t = tables[i];
      const text = await tableJson(t.schema_name, t.table_name);
      gzip.write(`${i ? ',' : ''}${JSON.stringify(`${t.schema_name}.${t.table_name}`)}:${text || '[]'}`);
    }
    gzip.end('}}');
    await done;
    const gz = Buffer.concat(out);

    const ist = new Date(Date.now() + 5.5 * 3600_000);
    const dd = String(ist.getUTCDate()).padStart(2, '0');
    const file = `backups/daily/db-${dd}.json.gz`;
    await putObject(file, gz, 'application/gzip');
    if (dd === '01') await putObject(`backups/monthly/db-${ist.toISOString().slice(0, 7)}.json.gz`, gz, 'application/gzip');

    const result = { file, bytes: gz.length, tables: tables.length };
    if (run) await admin.from('backup_runs').update({ status: 'ok', finished_at: new Date().toISOString(), ...result }).eq('id', run.id);
    return result;
  } catch (e: any) {
    console.error('backup failed', e);
    if (run) await admin.from('backup_runs').update({ status: 'failed', finished_at: new Date().toISOString(), error: String(e?.message || e).slice(0, 500) }).eq('id', run.id);
    throw e;
  }
}
