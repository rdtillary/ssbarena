import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { NDA2_GUIDE_COOKIE, guideStudent, readGuideToken, registerGuideStudent } from '@/lib/nda2-guide';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Chat between every guide buyer and the mentor (admin). The buyer is known by their payment token.
function buyer(req: Request) {
  return readGuideToken(req.headers.get('x-guide-token')) || readGuideToken(cookies().get(NDA2_GUIDE_COOKIE)?.value);
}

async function state(admin: any, paymentId: string) {
  let s = await guideStudent(admin, paymentId);
  if (!s) {
    await registerGuideStudent(paymentId);
    s = await guideStudent(admin, paymentId);
  }
  return s;
}

export async function GET(req: Request) {
  const paymentId = buyer(req);
  if (!paymentId) return NextResponse.json({ error: 'Buy the guide first.' }, { status: 403 });
  const admin = createAdminSupabase();
  const s = await state(admin, paymentId);
  if (!s) return NextResponse.json({ error: 'Chat is not set up yet.' }, { status: 503 });
  const { data } = await admin
    .from('guide_messages')
    .select('id, sender, body, created_at')
    .eq('payment_id', paymentId)
    .order('created_at', { ascending: true })
    .limit(300);
  return NextResponse.json({ ...s, messages: data || [] });
}

export async function POST(req: Request) {
  const paymentId = buyer(req);
  if (!paymentId) return NextResponse.json({ error: 'Buy the guide first.' }, { status: 403 });
  const payload = await req.json().catch(() => ({}));
  const admin = createAdminSupabase();
  const s = await state(admin, paymentId);
  if (!s) return NextResponse.json({ error: 'Chat is not set up yet.' }, { status: 503 });

  if (typeof payload?.name === 'string') {
    const name = payload.name.trim().slice(0, 60);
    if (!name) return NextResponse.json({ error: 'Enter your name.' }, { status: 400 });
    await admin.from('guide_students').update({ name }).eq('payment_id', paymentId);
    return NextResponse.json({ ok: true, name });
  }

  const body = String(payload?.body || '').trim();
  if (!body) return NextResponse.json({ error: 'Type a message.' }, { status: 400 });
  if (body.length > 1000) return NextResponse.json({ error: 'Max 1000 characters.' }, { status: 400 });
  // A light flood guard: at most 20 messages an hour.
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin
    .from('guide_messages')
    .select('id', { count: 'exact', head: true })
    .eq('payment_id', paymentId)
    .eq('sender', 'student')
    .gte('created_at', since);
  if ((count || 0) >= 20) return NextResponse.json({ error: 'Too many messages. Try again in an hour.' }, { status: 429 });

  const { data, error } = await admin
    .from('guide_messages')
    .insert({ payment_id: paymentId, sender: 'student', body })
    .select('id, sender, body, created_at')
    .single();
  if (error) return NextResponse.json({ error: 'Could not send.' }, { status: 500 });
  return NextResponse.json({ message: data });
}
