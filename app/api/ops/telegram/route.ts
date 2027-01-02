import { NextResponse } from 'next/server';
import { opsKeyOk } from '@/lib/ops-key';
import { shopTick } from '@/lib/shop-server';
import { reminderTick } from '@/lib/reminders';
import { previewKeyword, previewReports, runReports } from '@/lib/telegram-reports';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** Supabase pg_cron calls this every 2 minutes. ?wait=1 waits for the result; ?preview=1 and
 * ?ask=<keyword> show the text and send nothing. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  if (!opsKeyOk(q.get('key'))) return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  if (q.get('preview')) return NextResponse.json(await previewReports());
  const ask = q.get('ask');
  if (ask) {
    try {
      return NextResponse.json({ ask, answer: await previewKeyword(ask) });
    } catch (e: any) {
      return NextResponse.json({ ask, error: String(e?.error?.description || e?.message || e) }, { status: 500 });
    }
  }
  void shopTick(); // T-shirt orders: sends waiting ones to Qikink and reads delivery status
  void reminderTick(); // WhatsApp: renewal in 3 days, capsule payment not finished
  const job = runReports();
  return q.get('wait') ? NextResponse.json(await job) : NextResponse.json({ status: 'started' }, { status: 202 });
}
