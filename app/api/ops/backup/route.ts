import { NextResponse } from 'next/server';
import { recentBackup, runBackup } from '@/lib/backup';
import { opsKeyOk } from '@/lib/ops-key';
import { verifyAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

let running: Promise<unknown> | null = null;

/**
 * Starts the nightly backup (Supabase pg_cron calls this with ?key=OPS_SECRET at 2:30 AM IST).
 * ?retry=1 (3:10 and 4:10 AM) does nothing when a good backup already exists.
 * Answers at once and runs in the background; ?wait=1 waits for the result. Admin can open it too.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!opsKeyOk(url.searchParams.get('key')) && !(await verifyAdmin())) {
    return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  }
  if (url.searchParams.get('retry') && !running && (await recentBackup())) return NextResponse.json({ status: 'already done' });
  if (!running) {
    running = runBackup()
      .catch((e) => ({ error: String(e?.message || e) }))
      .finally(() => {
        running = null;
      });
  }
  if (url.searchParams.get('wait')) {
    const job = running;
    const out = await job;
    return NextResponse.json(out ?? { status: 'done' });
  }
  return NextResponse.json({ status: 'started' }, { status: 202 });
}
