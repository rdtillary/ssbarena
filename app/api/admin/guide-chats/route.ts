import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';

// GET               -> one conversation per guide buyer, newest first
// GET ?payment_id=X -> that buyer's messages (marks them read)
export async function GET(req: Request) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  const admin = createAdminSupabase();
  const pid = new URL(req.url).searchParams.get('payment_id');
  if (pid) {
    const { data, error } = await admin
      .from('guide_messages')
      .select('id, sender, body, created_at')
      .eq('payment_id', pid)
      .order('created_at', { ascending: true })
      .limit(500);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await admin.from('guide_messages').update({ read_by_admin: true }).eq('payment_id', pid).eq('sender', 'student').eq('read_by_admin', false);
    return NextResponse.json({ messages: data || [] });
  }
  const { data: students, error } = await admin.from('guide_students').select('id, payment_id, name, created_at').order('id', { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  const { data: msgs } = await admin
    .from('guide_messages')
    .select('payment_id, sender, body, created_at, read_by_admin')
    .order('created_at', { ascending: false })
    .limit(2000);
  const last = new Map<string, any>();
  const unread = new Map<string, number>();
  for (const m of msgs || []) {
    if (!last.has(m.payment_id)) last.set(m.payment_id, m);
    if (m.sender === 'student' && !m.read_by_admin) unread.set(m.payment_id, (unread.get(m.payment_id) || 0) + 1);
  }
  const threads = (students || []).map((s: any, i: number) => ({
    n: i + 1,
    payment_id: s.payment_id,
    name: s.name,
    bought_at: s.created_at,
    last_body: last.get(s.payment_id)?.body || null,
    last_sender: last.get(s.payment_id)?.sender || null,
    last_at: last.get(s.payment_id)?.created_at || s.created_at,
    unread: unread.get(s.payment_id) || 0,
  }));
  threads.sort((a: any, b: any) => (b.unread - a.unread) || (a.last_at < b.last_at ? 1 : -1));
  return NextResponse.json({ threads, buyers: students?.length || 0 });
}

// Reply as the mentor.
export async function POST(req: Request) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  const payload = await req.json().catch(() => ({}));
  const pid = String(payload?.payment_id || '');
  const body = String(payload?.body || '').trim();
  if (!pid || !body) return NextResponse.json({ error: 'Missing buyer or message' }, { status: 400 });
  if (body.length > 1000) return NextResponse.json({ error: 'Max 1000 characters.' }, { status: 400 });
  const { data, error } = await createAdminSupabase()
    .from('guide_messages')
    .insert({ payment_id: pid, sender: 'mentor', body, read_by_admin: true })
    .select('id, sender, body, created_at')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ message: data });
}
