import { NextResponse } from 'next/server';
import { geminiKeys } from '@/lib/gemini-backup';
import { r2Configured } from '@/lib/r2';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { healthReport } from '@/lib/ops-report';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET /api/health            quick check (used by uptime monitors)
 * GET /api/health?ping=cron  same, and records a heartbeat in the database (Supabase pg_cron,
 *                            every 10 min). This also keeps the free Render service awake and
 *                            the free Supabase project from pausing.
 * GET /api/health?report=1   daily report used by .github/workflows/site-health.yml. No user
 *                            data: counts, statuses and scrubbed error messages only.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  let db: 'ok' | 'error' | undefined;
  if (url.searchParams.get('ping') === 'cron') {
    try {
      const at = new Date(Math.floor(Date.now() / 60000) * 60000).toISOString();
      // ms = seconds the server has been up, as ms (a small number right after a cold start).
      const { error } = await createAdminSupabase().from('uptime_beats').upsert({ at, ms: Math.round(process.uptime() * 1000) % 2_000_000_000 });
      if (error) throw error;
      db = 'ok';
    } catch (e) {
      console.error('health: database heartbeat failed', e);
      db = 'error';
    }
  }
  if (url.searchParams.get('report')) {
    const report = await healthReport();
    return NextResponse.json(report, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  }
  return NextResponse.json(
    {
      status: db === 'error' ? 'degraded' : 'ok',
      service: 'ssb-arena',
      timestamp: new Date().toISOString(),
      ...(db ? { db } : {}),
      // Which AI services have keys on the server (no key values are shown).
      ai: { groq: Boolean(process.env.GROQ_API_KEY), geminiKeys: geminiKeys().length },
      // true when new recordings go to the S3 bucket (Backblaze/R2) instead of Supabase.
      recordingsBucket: r2Configured(),
    },
    { status: db === 'error' ? 503 : 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
