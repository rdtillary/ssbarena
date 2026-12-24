import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { opsKeyOk } from '@/lib/ops-key';
import { verifyAdmin } from '@/lib/admin-auth';
import { bucketFileSize, listBucket, putInBucket, r2Configured } from '@/lib/r2';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * One-off move of the recordings saved in Supabase Storage (bucket narration-audio) to the
 * Backblaze bucket, under the same path with "narration-audio/" in front. Copies only: nothing
 * is deleted from Supabase and no saved links are changed here. Safe to run again: files
 * already in Backblaze with the same size are skipped.
 *   ?key=OPS_SECRET          start (answers at once, runs in the background)
 *   ?key=OPS_SECRET&status=1 progress and failures
 *   ?key=OPS_SECRET&delete=1 afterwards: deletes the Supabase originals, but only those whose
 *                            Backblaze copy exists with the same size (rd approved, 24 Dec 2026)
 */
const BUCKET = 'narration-audio';

type Report = {
  startedAt: string;
  finishedAt?: string;
  total: number;
  copied: number;
  alreadyThere: number;
  bytes: number;
  failed: { path: string; why: string }[];
  deleted?: number;
  error?: string;
};
let report: Report | null = null;
let running: Promise<void> | null = null;

async function listAll(admin: ReturnType<typeof createAdminSupabase>, prefix = ''): Promise<{ path: string; size: number; type: string }[]> {
  const out: { path: string; size: number; type: string }[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from(BUCKET).list(prefix, { limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw new Error(`list ${prefix || '/'}: ${error.message}`);
    for (const it of data || []) {
      const path = prefix ? `${prefix}/${it.name}` : it.name;
      if (it.id === null) out.push(...(await listAll(admin, path))); // a folder
      else out.push({ path, size: Number(it.metadata?.size ?? -1), type: String(it.metadata?.mimetype || 'audio/webm') });
    }
    if (!data || data.length < 1000) break;
  }
  return out;
}

async function run(del: boolean) {
  const admin = createAdminSupabase();
  const r = report!;
  if (del) r.deleted = 0;
  const toDelete: string[] = [];
  const flush = async (all = false) => {
    while (toDelete.length >= (all ? 1 : 100)) {
      const batch = toDelete.splice(0, 100);
      const { error } = await admin.storage.from(BUCKET).remove(batch);
      if (error) r.failed.push({ path: `${batch.length} files`, why: `delete: ${error.message}` });
      else r.deleted! += batch.length;
    }
  };
  const files = await listAll(admin);
  r.total = files.length;
  // One listing instead of a HEAD per file: HEADs count against Backblaze's free daily cap of
  // 2,500 download calls, which the first run used up.
  const inBucket = await listBucket(`${BUCKET}/`);
  let i = 0;
  const worker = async () => {
    while (i < files.length) {
      const f = files[i++];
      const key = `${BUCKET}/${f.path}`;
      try {
        const have = inBucket.has(key) ? inBucket.get(key)! : null;
        if (have !== null && (f.size < 0 || have === f.size)) {
          r.alreadyThere++;
          if (del && have === f.size) {
            toDelete.push(f.path);
            await flush();
          }
          continue;
        }
        if (del) continue; // delete mode never copies: anything not safely in Backblaze stays
        const { data, error } = await admin.storage.from(BUCKET).download(f.path);
        if (error || !data) throw new Error(`download: ${error?.message || 'empty'}`);
        const buf = Buffer.from(await data.arrayBuffer());
        if (!(await putInBucket(key, buf, f.type))) throw new Error('upload refused');
        const now = await bucketFileSize(key);
        if (now !== buf.length) throw new Error(`size check: ${now} vs ${buf.length}`);
        r.copied++;
        r.bytes += buf.length;
      } catch (e: any) {
        r.failed.push({ path: f.path, why: String(e?.message || e).slice(0, 200) });
      }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (del) await flush(true);
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!opsKeyOk(url.searchParams.get('key')) && !(await verifyAdmin())) {
    return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  }
  if (!r2Configured()) return NextResponse.json({ error: 'Bucket not configured' }, { status: 503 });
  if (url.searchParams.get('status')) return NextResponse.json({ running: Boolean(running), report });
  if (!running) {
    report = { startedAt: new Date().toISOString(), total: 0, copied: 0, alreadyThere: 0, bytes: 0, failed: [] };
    running = run(url.searchParams.get('delete') === '1')
      .catch((e) => {
        report!.error = String(e?.message || e);
      })
      .finally(() => {
        report!.finishedAt = new Date().toISOString();
        running = null;
      });
  }
  return NextResponse.json({ status: 'started', report }, { status: 202 });
}
