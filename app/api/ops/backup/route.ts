import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { runBackup } from '@/lib/backup';
import { verifyAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

let running: Promise<unknown> | null = null;

const keyOk = (given: string | null) => {
  const want = process.env.OPS_SECRET || '';
  if (!want || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

/**
 * Starts the nightly backup (Supabase pg_cron calls this with ?key=OPS_SECRET at 2:30 AM IST).
 * Answers at once and runs in the background; ?wait=1 waits for the result. Admin can open it too.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!keyOk(url.searchParams.get('key')) && !(await verifyAdmin())) {
    return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  }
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
