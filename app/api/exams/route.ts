import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { EXAM_SERIES } from '@/lib/exams';
import { currentUser, isAdminUser, ownsSeries } from '@/lib/exam-server';

export const dynamic = 'force-dynamic';

// All series with their published tests (no questions or answers).
export async function GET() {
  try {
    const user = await currentUser();
    const admin = createAdminSupabase();

    const { data: tests, error } = await admin
      .from('mock_tests')
      .select('id, series_id, title, paper, duration_minutes, question_count, is_free')
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });
    if (error) throw new Error(error.message);

    const latest = new Map<number, any>();
    if (user) {
      const { data: attempts } = await admin
        .from('mock_attempts')
        .select('id, test_id, submitted_at, score')
        .eq('user_id', user.id)
        .order('id', { ascending: false });
      (attempts || []).forEach((a: any) => {
        if (!latest.has(a.test_id)) latest.set(a.test_id, a);
      });
    }

    const series = [];
    for (const s of EXAM_SERIES) {
      const owned = user ? isAdminUser(user.email) || (await ownsSeries(admin, user.id, s.id)) : false;
      series.push({
        ...s,
        owned,
        tests: (tests || [])
          .filter((t: any) => t.series_id === s.id)
          .map(({ series_id, ...t }: any) => {
            const a = latest.get(t.id);
            return {
              ...t,
              attempt: a ? { id: a.id, submitted: Boolean(a.submitted_at), score: a.score === null ? null : Number(a.score) } : null,
            };
          }),
      });
    }
    return NextResponse.json({ series });
  } catch (e: any) {
    console.error('Loading exam series failed', e?.message);
    return NextResponse.json({ error: 'Could not load the test series.' }, { status: 500 });
  }
}
