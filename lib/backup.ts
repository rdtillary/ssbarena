import http from 'http';
import https from 'https';
import zlib from 'zlib';
import { pipeline } from 'stream';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { putObject } from '@/lib/r2';

/**
 * Nightly database backup (free): every public table plus auth.users and auth.identities as
 * JSON, gzipped, saved in the PRIVATE recordings bucket (Backblaze B2):
 *   backups/daily/db-<day of month>.json.gz   (overwritten each month: the last ~31 days)
 *   backups/monthly/db-<YYYY-MM>.json.gz       (made on the 1st, kept)
 * Runs are logged in public.backup_runs. Restore: see supabase/RESTORE-BACKUP.md.
 */
const ROWS = ',"rows":[';

/**
 * Copies one page of rows from the database into the backup without ever holding it as a JS
 * string: whole pages as strings ran the 512 MB server out of memory. Plain http(s) and not
 * fetch(), because Next.js wraps fetch and keeps copies of answers.
 */
function copyPage(schema: string, table: string, after: unknown, write: (b: Buffer) => Promise<void>, separator: string) {
  const url = new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/backup_table_page`);
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const body = JSON.stringify({ p_schema: schema, p_table: table, p_after: after });
  return new Promise<{ n: number; last: unknown }>((resolve, reject) => {
    const req = (url.protocol === 'https:' ? https : http).request(
      url,
      { method: 'POST', headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          // Ask for a compressed answer: every byte the database sends counts as Supabase egress
          // (5 GB a month on the free plan), and the whole database comes down every night.
          'Accept-Encoding': 'gzip',
        } },
      async (raw) => {
        // Unzip on the fly; the rows are copied piece by piece as before.
        const zipped = /gzip/i.test(String(raw.headers['content-encoding'] || ''));
        // pipeline (not pipe) so a dropped connection also ends the unzip with an error.
        const res = Object.assign(zipped ? pipeline(raw, zlib.createGunzip(), () => {}) : raw, { statusCode: raw.statusCode });
        try {
          let head = Buffer.alloc(0);
          let info: { n: number; last: unknown } | null = null;
          let tail = Buffer.alloc(0); // the last two bytes, "]}", are not part of the rows
          for await (const chunk of res as AsyncIterable<Buffer>) {
            let data = chunk;
            if (!info) {
              head = Buffer.concat([head, chunk]);
              const at = head.indexOf(ROWS);
              if (res.statusCode !== 200 || at < 0) {
                if (head.length > 100_000) throw new Error('unexpected answer');
                continue;
              }
              info = JSON.parse(head.subarray(0, at).toString() + '}');
              data = head.subarray(at + ROWS.length);
              if (info!.n && separator) await write(Buffer.from(separator));
            }
            const all = tail.length ? Buffer.concat([tail, data]) : data;
            tail = Buffer.from(all.subarray(Math.max(0, all.length - 2)));
            if (all.length > 2) await write(all.subarray(0, all.length - 2));
          }
          if (!info) throw new Error(`${res.statusCode} ${head.toString().slice(0, 200)}`);
          if (tail.toString() !== ']}') throw new Error('answer was cut off');
          resolve(info);
        } catch (e) {
          reject(e);
        }
      }
    );
    req.setTimeout(60_000, () => req.destroy(new Error('database did not answer')));
    req.on('error', reject);
    req.end(body);
  });
}

async function writeTable(schema: string, table: string, write: (b: Buffer) => Promise<void>): Promise<number> {
  let after: unknown = null;
  let total = 0;
  for (;;) {
    let page: { n: number; last: unknown };
    let started = false;
    const put = (b: Buffer) => {
      started = true;
      return write(b);
    };
    for (let attempt = 1; ; attempt++) {
      try {
        page = await copyPage(schema, table, after, put, total ? ',' : '');
        break;
      } catch (e: any) {
        // Rows already written can't be taken back, so only a page that wrote nothing is retried.
        if (started || attempt === 3) throw new Error(`${schema}.${table}: ${String(e?.message || e).slice(0, 200)}`);
        await new Promise((r) => setTimeout(r, 3000 * attempt));
      }
    }
    if (!page.n) return total;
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
    const write = (text: string | Buffer) => new Promise<void>((ok, fail) => gzip.write(text, (e) => (e ? fail(e) : ok())));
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
      rows += await writeTable(t.schema_name, t.table_name, write);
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
