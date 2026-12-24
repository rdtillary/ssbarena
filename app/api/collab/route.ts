import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { COLLAB_KINDS } from '@/lib/collab';
import { reportSoon } from '@/lib/telegram-reports';

export const runtime = 'nodejs';

const HOUR = 3600_000;
let windowStart = Date.now();
let total = 0;
const byIp = new Map<string, number>();

/** The /collaborate form. Saved in collab_requests; the Telegram channel hears about it within seconds. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== 'object') return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  if (b.website) return NextResponse.json({ ok: true }); // a bot filled the hidden box

  const text = (v: unknown, max: number) => String(v ?? '').replace(/\u0000/g, '').trim().slice(0, max);
  const row = {
    name: text(b.name, 80), brand: text(b.brand, 100), contact: text(b.contact, 120), link: text(b.link, 200) || null,
    kind: COLLAB_KINDS.includes(b.kind) ? b.kind : 'Something else', budget: text(b.budget, 60) || null, message: text(b.message, 1000), source: text(b.source, 40) || null,
  };
  if (!row.name || !row.brand || row.message.length < 10) return NextResponse.json({ error: 'Please fill in your name, brand and idea.' }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(row.contact) && row.contact.replace(/\D/g, '').length < 10) {
    return NextResponse.json({ error: 'Please give a full mobile number or email, so we can reply.' }, { status: 400 });
  }

  if (Date.now() - windowStart > HOUR) {
    windowStart = Date.now();
    total = 0;
    byIp.clear();
  }
  const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  if (total >= 40 || (byIp.get(ip) || 0) >= 4) return NextResponse.json({ error: 'Too many requests. Please try again in an hour.' }, { status: 429 });
  total++;
  byIp.set(ip, (byIp.get(ip) || 0) + 1);

  const { error } = await createAdminSupabase().from('collab_requests').insert(row);
  if (error) {
    console.error('collab request not saved', error.message);
    return NextResponse.json({ error: 'Could not send it. Please try again.' }, { status: 500 });
  }
  reportSoon();
  return NextResponse.json({ ok: true });
}
