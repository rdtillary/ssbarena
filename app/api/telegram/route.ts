import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createLiveAdminSupabase } from '@/lib/supabase/admin';
import { answerKeyword, readKeyword, webhookSecret } from '@/lib/telegram-reports';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const seen = new Set<number>();

/** Telegram calls this for every new post in the channel. Keywords get an answer, the rest is ignored. */
export async function POST(req: Request) {
  const given = req.headers.get('x-telegram-bot-api-secret-token') || '';
  const { data } = await createLiveAdminSupabase().from('telegram_config').select('bot_token').eq('id', 1).maybeSingle();
  const want = data?.bot_token ? webhookSecret(data.bot_token) : '';
  if (!want || given.length !== want.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(want))) {
    return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  }
  const update = await req.json().catch(() => null);
  const post = update?.channel_post || update?.message;
  // Old posts arrive together after the site was down; answering them late would only confuse.
  const recent = post?.date && Date.now() / 1000 - post.date < 600;
  if (recent && readKeyword(post.text) && !seen.has(update.update_id)) {
    seen.add(update.update_id);
    if (seen.size > 500) seen.clear();
    // Answer Telegram at once, or it sends the same post again.
    void answerKeyword(update).catch((e) => console.error('telegram answer', String(e?.message || e)));
  }
  return NextResponse.json({ ok: true });
}
