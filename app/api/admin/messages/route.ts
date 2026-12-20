import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';
import { sweepUnanswered } from '@/lib/ask-server';
import { askAiConfigured, askAiStatus, CANNED_REPLY } from '@/lib/ask-ai';

export const runtime = 'nodejs';

// GET            -> list of conversations (one per aspirant), newest first
// GET ?user_id=X -> full thread for that aspirant (also marks it read)
export async function GET(req: Request) {
  if (!(await verifyAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  const admin = createAdminSupabase();
  const userId = new URL(req.url).searchParams.get('user_id');

  if (userId) {
    const { data, error } = await admin
      .from('candidate_messages')
      .select('id, sender, body, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .limit(500);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await admin
      .from('candidate_messages')
      .update({ read_by_admin: true })
      .eq('user_id', userId)
      .eq('sender', 'user')
      .eq('read_by_admin', false);
    return NextResponse.json({ messages: data || [] });
  }

  // Every conversation, not just the latest 1000 messages.
  const data: any[] = [];
  for (let page = 0; page < 20; page++) {
    const { data: rows, error } = await admin
      .from('candidate_messages')
      .select('user_id, sender, body, created_at, read_by_admin')
      .order('created_at', { ascending: false })
      .range(page * 1000, page * 1000 + 999);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    data.push(...(rows || []));
    if (!rows || rows.length < 1000) break;
  }

  // Answer any chat the AI missed (at most every 10 minutes, in the background).
  if (askAiConfigured()) sweepUnanswered().catch(() => {});

  const threads = new Map<string, any>();
  for (const m of data) {
    const t = threads.get(m.user_id) || {
      user_id: m.user_id,
      last_body: m.body,
      last_sender: m.sender,
      last_at: m.created_at,
      unread: 0,
      count: 0,
      needs_reply: m.sender === 'user' || CANNED_REPLY.test(m.body),
    };
    t.count += 1;
    if (m.sender === 'user' && !m.read_by_admin) t.unread += 1;
    threads.set(m.user_id, t);
  }

  const ids = Array.from(threads.keys());
  const emails: Record<string, string> = {};
  const names: Record<string, string> = {};
  for (let i = 0; i < ids.length; i += 200) {
    const { data: profiles } = await admin.from('profiles').select('id, email, full_name').in('id', ids.slice(i, i + 200));
    (profiles || []).forEach((p: any) => {
      emails[p.id] = p.email;
      names[p.id] = p.full_name || '';
    });
  }

  // Newest activity (last message from either side) on top.
  const list = Array.from(threads.values())
    .sort((a, b) => (a.last_at < b.last_at ? 1 : a.last_at > b.last_at ? -1 : 0))
    .map((t) => ({
    ...t,
    email: emails[t.user_id] || 'unknown',
    name: names[t.user_id] || '',
  }));
  return NextResponse.json({ threads: list, ai: askAiConfigured(), aiStatus: askAiStatus });
}

// Reply as the Cadet.
export async function POST(req: Request) {
  if (!(await verifyAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const userId = String(payload?.user_id || '');
  const body = String(payload?.body || '').trim();
  if (!userId || !body) return NextResponse.json({ error: 'Missing user or message' }, { status: 400 });
  if (body.length > 1000) return NextResponse.json({ error: 'Max 1000 characters.' }, { status: 400 });

  const admin = createAdminSupabase();
  const { data, error } = await admin
    .from('candidate_messages')
    .insert({ user_id: userId, sender: 'cadet', body, read_by_admin: true })
    .select('id, sender, body, created_at')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ message: data });
}
