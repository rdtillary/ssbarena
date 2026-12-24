import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { opsKeyOk } from '@/lib/ops-key';
import { verifyAdmin } from '@/lib/admin-auth';
import { bucketFileSize, putInBucket, r2Configured } from '@/lib/r2';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * One-off move of the recordings saved in Supabase Storage (bucket narration-audio) to the
 * Backblaze bucket, under the same path with "narration-audio/" in front. Copies only: nothing
 * is deleted from Supabase and no saved links are changed here. Safe to run again: files
 * already in Backblaze with the same size are skipped.
 *   ?key=OPS_SECRET          start (answers at once, runs in the background)
 *   ?key=OPS_SECRET&status=1 progress and failures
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

async function run() {
  const admin = createAdminSupabase();
  const r = report!;
  const files = await listAll(admin);
  r.total = files.length;
  let i = 0;
  const worker = async () => {
    while (i < files.length) {
      const f = files[i++];
      const key = `${BUCKET}/${f.path}`;
      try {
        const have = await bucketFileSize(key);
        if (have !== null && (f.size < 0 || have === f.size)) {
          r.alreadyThere++;
          continue;
        }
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
    running = run()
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
