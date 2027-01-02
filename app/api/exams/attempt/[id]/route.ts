import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { attemptViewWithStats, currentUser, finishAttempt, viewedCapsule } from '@/lib/exam-server';
import { syncPrep } from '@/lib/prep-server';

// Network delay allowed after the timer ends.
const GRACE_MS = 60_000;

// Autosaves answers; with `submit: true` also scores the test.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Please sign in first' }, { status: 401 });
  const body = await req.json().catch(() => ({}));

  try {
    const admin = createAdminSupabase();
    const { data: attempt } = await admin
      .from('mock_attempts')
      .select('*')
      .eq('id', Number(params.id) || 0)
      .eq('user_id', user.id)
      .maybeSingle();
    if (!attempt) return NextResponse.json({ error: 'Attempt not found.' }, { status: 404 });
    const { data: test } = await admin.from('mock_tests').select('*').eq('id', attempt.test_id).single();

    const late = Date.now() > new Date(attempt.ends_at).getTime() + GRACE_MS;
    if (!attempt.submitted_at && !late && body.answers && typeof body.answers === 'object') {
      const clean: Record<string, number> = {};
      for (const [k, v] of Object.entries(body.answers)) {
        const i = Number(k);
        if (Number.isInteger(i) && i >= 0 && i < test.questions.length && Number.isInteger(v) && (v as number) >= 0 && (v as number) < 4) {
          clean[i] = v as number;
        }
      }
      const { error } = await admin.from('mock_attempts').update({ answers: clean }).eq('id', attempt.id).is('submitted_at', null);
      if (error) throw new Error(error.message);
      attempt.answers = clean;
    }

    if (body.submit || late) {
      const capsule = viewedCapsule(body.capsule, test);
      const view = await attemptViewWithStats(admin, await finishAttempt(admin, attempt, test), test, capsule);
      try {
        const { prep, before } = await syncPrep(admin, user.id, capsule);
        view.prep = { before, percent: prep.percent, marks: prep.marks, max: prep.max };
      } catch (e: any) {
        // The result matters more; the capsule page counts this test on the next visit.
        console.error('Preparation bar failed', e?.message);
      }
      return NextResponse.json(view);
    }
    return NextResponse.json({ saved: true });
  } catch (e: any) {
    console.error('Saving mock attempt failed', e?.message);
    return NextResponse.json({ error: 'Could not save. Check your connection.' }, { status: 500 });
  }
}
