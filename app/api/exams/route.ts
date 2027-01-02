import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { EXAM_SERIES, capsuleHasTest } from '@/lib/exams';
import { currentUser, isAdminUser, ownedSeries } from '@/lib/exam-server';

export const dynamic = 'force-dynamic';

// The published test list changes only when the admin publishes, so it is kept for 5 minutes
// instead of being read from the database on every visit.
const TESTS_MS = 5 * 60_000;
const memo = globalThis as { __examTests?: { at: number; rows: any[] } };
async function publishedTests(admin: any) {
  if (memo.__examTests && Date.now() - memo.__examTests.at < TESTS_MS) return memo.__examTests.rows;
  // Supabase returns at most 1,000 rows per read, and there are more tests than that: read in pages.
  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from('mock_tests')
      .select('id, series_id, title, paper, duration_minutes, question_count, is_free')
      .eq('is_published', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  memo.__examTests = { at: Date.now(), rows };
  return memo.__examTests.rows;
}

// All series with their published tests (no questions or answers).
export async function GET() {
  try {
    const user = await currentUser();
    const admin = createAdminSupabase();

    const tests = await publishedTests(admin);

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

    // The preparation bar on each capsule card. Left out if it cannot be read.
    const prep = new Map<string, number>();
    if (user) {
      const { data: rows } = await admin.from('exam_prep').select('series_id, percent').eq('user_id', user.id);
      (rows || []).forEach((r: any) => prep.set(r.series_id, Number(r.percent)));
    }

    const access = user && !isAdminUser(user.email) ? await ownedSeries(admin, user.id) : null;
    // Capsules this person started to pay for in the last 14 days (the card on the home page).
    const unpaid = new Set<string>();
    if (user && access && !access.all) {
      const { data: orders } = await admin
        .from('payment_orders')
        .select('plan')
        .eq('user_id', user.id)
        .eq('status', 'created')
        .like('plan', 'exam:%')
        .gte('created_at', new Date(Date.now() - 14 * 86400_000).toISOString());
      (orders || []).forEach((o: any) => unpaid.add(String(o.plan).slice('exam:'.length)));
    }
    const series = [];
    for (const s of EXAM_SERIES) {
      const owned = user ? !access || access.all || access.series.has(s.id) : false;
      series.push({
        ...s,
        owned,
        unpaid: !owned && unpaid.has(s.id),
        prep: prep.get(s.id) || 0,
        tests: (tests || [])
          .filter((t: any) => capsuleHasTest(s.id, t))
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
    return NextResponse.json({ error: 'Could not load the capsules.' }, { status: 500 });
  }
}
