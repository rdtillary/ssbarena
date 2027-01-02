import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { attemptViewWithStats, currentUser, finishAttempt, isAdminUser, canOpenTest, viewedCapsule } from '@/lib/exam-server';

// Starts a test, resumes the running one, or (without `retake`) shows the last result.
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Please sign in first' }, { status: 401 });
  const { testId, retake, capsule } = await req.json().catch(() => ({}));

  try {
    const admin = createAdminSupabase();
    const { data: test } = await admin.from('mock_tests').select('*').eq('id', Number(testId) || 0).maybeSingle();
    const adminUser = isAdminUser(user.email);
    if (!test || (!test.is_published && !adminUser)) {
      return NextResponse.json({ error: 'Test not found.' }, { status: 404 });
    }
    const from = viewedCapsule(capsule, test);
    if (!test.is_free && !adminUser && !(await canOpenTest(admin, user.id, test))) {
      return NextResponse.json({ error: 'Buy the capsule to open this test.', seriesId: from }, { status: 402 });
    }

    const { data: last, error: lastErr } = await admin
      .from('mock_attempts')
      .select('*')
      .eq('user_id', user.id)
      .eq('test_id', test.id)
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (lastErr) throw new Error(lastErr.message);

    if (last && !last.submitted_at) {
      const over = Date.now() > new Date(last.ends_at).getTime();
      return NextResponse.json(await attemptViewWithStats(admin, over ? await finishAttempt(admin, last, test) : last, test, from));
    }
    if (last && !retake) return NextResponse.json(await attemptViewWithStats(admin, last, test, from));

    const { data: created, error } = await admin
      .from('mock_attempts')
      .insert({
        user_id: user.id,
        test_id: test.id,
        ends_at: new Date(Date.now() + test.duration_minutes * 60000).toISOString(),
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return NextResponse.json(await attemptViewWithStats(admin, created, test, from));
  } catch (e: any) {
    console.error('Starting mock test failed', e?.message);
    return NextResponse.json({ error: 'Could not start the test. Please try again.' }, { status: 500 });
  }
}
