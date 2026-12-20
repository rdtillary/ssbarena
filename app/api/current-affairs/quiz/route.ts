import { NextResponse } from 'next/server';
import { caViewer } from '@/lib/ca-server';

export const dynamic = 'force-dynamic';

/** Body: { day: 'YYYY-MM-DD', score: number, total: number }. Keeps the best score. */
export async function POST(req: Request) {
  const { user, admin } = await caViewer();
  if (!user) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const day = String(body?.day || '');
  const total = Math.max(1, Math.min(50, Math.round(Number(body?.total) || 0)));
  const score = Math.max(0, Math.min(total, Math.round(Number(body?.score) || 0)));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return NextResponse.json({ error: 'Bad day' }, { status: 400 });
  const { data: prev } = await admin.from('ca_quiz_attempts').select('score').eq('user_id', user.id).eq('day', day).maybeSingle();
  if (prev && prev.score >= score) return NextResponse.json({ ok: true, best: prev.score });
  const { error } = await admin
    .from('ca_quiz_attempts')
    .upsert({ user_id: user.id, day, score, total, created_at: new Date().toISOString() }, { onConflict: 'user_id,day' });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, best: score });
}
