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
/** Rows are copied as text, a page at a time, to keep memory low on the 512 MB server. */
async function writeTable(admin: any, schema: string, table: string, write: (text: string) => Promise<void>): Promise<number> {
  let after: unknown = null;
  let total = 0;
  for (;;) {
    let page: { rows: string; n: number; last: unknown } | null = null;
    let problem = '';
    for (let attempt = 0; attempt < 3 && !page; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, 3000 * attempt));
      const { data, error } = await admin.rpc('backup_table_page', { p_schema: schema, p_table: table, p_after: after });
      if (error) problem = error.message;
      else page = data;
    }
    if (!page) throw new Error(`${schema}.${table}: ${problem.slice(0, 200)}`);
    if (!page.n) return total;
    await write((total ? ',' : '') + page.rows);
    total += page.n;
    after = page.last;
  }
}

/** True when a good backup was made in the last 20 hours. */
export async function recentBackup(): Promise<boolean> {
  const { data } = await createAdminSupabase()
    .from('backup_runs').select('id').eq('status', 'ok').gt('finished_at', new Date(Date.now() - 20 * 3600_000).toISOString()).limit(1);
  return Boolean(data?.length);
}

// On globalThis, because Next.js can load this file once per route.
const flag = globalThis as { __backupRunning?: boolean };
export const backupRunning = () => Boolean(flag.__backupRunning);

export async function runBackup() {
  flag.__backupRunning = true;
  try {
    return await makeBackup();
  } finally {
    flag.__backupRunning = false;
  }
}

async function makeBackup(): Promise<{ file: string; bytes: number; tables: number }> {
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

    const gzip = zlib.createGzip({ level: 6 });
    // Waits until the text is compressed. The free server's CPU is slower than the database, so
    // without this the pages pile up in memory and the server is killed (512 MB limit).
    const write = (text: string) => new Promise<void>((ok, fail) => gzip.write(text, (e) => (e ? fail(e) : ok())));
    const out: Buffer[] = [];
    gzip.on('data', (c: Buffer) => out.push(c));
    const done = new Promise<void>((resolve, reject) => {
      gzip.on('end', resolve);
      gzip.on('error', reject);
    });
    await write(`{"created":"${new Date().toISOString()}","tables":{`);
    let rows = 0;
    for (let i = 0; i < tables.length; i++) {
      const t = tables[i];
      await write(`${i ? ',' : ''}${JSON.stringify(`${t.schema_name}.${t.table_name}`)}:[`);
      rows += await writeTable(admin, t.schema_name, t.table_name, write);
      await write(']');
    }
    gzip.end('}}');
    await done;
    const gz = Buffer.concat(out);

    const ist = new Date(Date.now() + 5.5 * 3600_000);
    const dd = String(ist.getUTCDate()).padStart(2, '0');
    const file = `backups/daily/db-${dd}.json.gz`;
    await putObject(file, gz, 'application/gzip');
    if (dd === '01') await putObject(`backups/monthly/db-${ist.toISOString().slice(0, 7)}.json.gz`, gz, 'application/gzip');

    const result = { file, bytes: gz.length, tables: tables.length, rows };
    if (run) await admin.from('backup_runs').update({ status: 'ok', finished_at: new Date().toISOString(), ...result }).eq('id', run.id);
    return result;
  } catch (e: any) {
    console.error('backup failed', e);
    if (run) await admin.from('backup_runs').update({ status: 'failed', finished_at: new Date().toISOString(), error: String(e?.message || e).slice(0, 500) }).eq('id', run.id);
    throw e;
  }
}
