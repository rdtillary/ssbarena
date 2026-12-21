import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { checkAiCap, countAiUse } from '@/lib/ai-cap';
import { generateSrtReport, type SrtResponse } from '@/lib/srt-ai';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Returns the AI psychologist review of a typed SRT attempt, generating and saving it the first time.
export async function POST(req: Request) {
  const { data: auth } = await createServerSupabase().auth.getUser();
  if (!auth?.user) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });

  let attemptId: unknown;
  try {
    attemptId = (await req.json())?.attempt_id;
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  if (!attemptId) return NextResponse.json({ error: 'Missing attempt.' }, { status: 400 });

  const admin = createAdminSupabase();
  const { data: attempt } = await admin
    .from('user_attempts')
    .select('id, user_id, attempt_type, scenario_title, payload')
    .eq('id', attemptId)
    .single();
  if (!attempt || attempt.user_id !== auth.user.id || attempt.attempt_type !== 'SRT') {
    return NextResponse.json({ error: 'Attempt not found.' }, { status: 404 });
  }

  const payload = (attempt.payload || {}) as { responses?: SrtResponse[]; ai?: unknown };
  const responses = Array.isArray(payload.responses) ? payload.responses : [];
  const base = { title: attempt.scenario_title, responses };
  if (payload.ai) return NextResponse.json({ ...base, report: payload.ai });
  if (!responses.some((r) => String(r?.reaction || '').trim())) {
    return NextResponse.json({ error: 'This attempt has no typed reactions to review.' }, { status: 422 });
  }

  const cap = await checkAiCap(req);
  if (!cap.ok) return NextResponse.json({ error: cap.message, capped: true }, { status: 429 });

  try {
    const report = await generateSrtReport(responses);
    await countAiUse(cap);
    await admin.from('user_attempts').update({ payload: { ...payload, ai: report } }).eq('id', attempt.id);
    return NextResponse.json({ ...base, report });
  } catch (err: any) {
    console.error('SRT evaluate failed', err);
    const busy = /429|rate/i.test(String(err?.message));
    return NextResponse.json(
      { error: busy ? 'The AI psychologist is busy. Wait a few seconds and press Retry.' : 'Could not prepare the feedback. Press Retry.' },
      { status: 502 }
    );
  }
}
