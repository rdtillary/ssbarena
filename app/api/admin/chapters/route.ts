import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';
import { CHAPTERS, isChapterTest } from '@/lib/chapters';
import { applyCode, planSets } from '@/lib/chapter-build';

export const dynamic = 'force-dynamic';

const denied = () => NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

async function loadAll(admin: any) {
  const rows: any[] = [];
  // Small pages, because every row carries a whole paper.
  for (let from = 0; ; from += 50) {
    const { data, error } = await admin.from('mock_tests').select('*').order('id').range(from, from + 49);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 50) break;
  }
  return { sources: rows.filter((t) => !isChapterTest(t)), sets: rows.filter(isChapterTest) };
}

// Source tests with their question text, used to build the Gemini prompt.
export async function GET() {
  if (!(await verifyAdmin())) return denied();
  try {
    const { sources, sets } = await loadAll(createAdminSupabase());
    return NextResponse.json({
      sets: sets.length,
      tests: sources.map((t) => ({
        id: t.id,
        title: t.title,
        paper: t.paper,
        tagged: t.questions.filter((q: any) => q.chapter).length,
        questions: t.questions.map((q: any) => ({ q: q.q, options: q.options, chapter: q.chapter || null })),
      })),
    });
  } catch (e: any) {
    return bad(e.message);
  }
}

// { code, apply }: without `apply` it only reports what would happen.
export async function POST(req: Request) {
  if (!(await verifyAdmin())) return denied();
  const { code, apply } = await req.json().catch(() => ({}));
  try {
    const admin = createAdminSupabase();
    const { sources, sets } = await loadAll(admin);
    const { changed, tagged, warnings } = applyCode(String(code || ''), sources);
    const { plan, remove } = planSets(sources, sets);
    const perChapter = CHAPTERS.map((c) => ({
      name: c.paper === 'gat' ? `${c.subject}: ${c.name}` : c.name,
      questions: plan.filter((p) => p.chapter.code === c.code).reduce((a, p) => a + p.questions.length, 0),
    })).filter((c) => c.questions);
    const reset = plan.filter((p) => p.reset).length + remove.length;
    const summary = { tagged, tests: changed.size, sets: plan.length, reset, perChapter, warnings };
    if (!apply) return NextResponse.json(summary);
    if (!tagged) return bad('Nothing to apply: no question matched.');

    const check = ({ error }: any) => { if (error) throw new Error(error.message); };
    for (const t of sources.filter((t) => changed.has(t.id))) {
      check(await admin.from('mock_tests').update({ questions: t.questions }).eq('id', t.id));
    }
    for (const p of plan) {
      const maths = p.chapter.paper === 'maths';
      const row = {
        paper: maths ? 'Mathematics' : 'GAT',
        duration_minutes: Math.ceil(p.questions.length * (maths ? 1.25 : 1)),
        marks_correct: maths ? 2.5 : 4,
        marks_wrong: maths ? 0.8333 : 1.3333,
        questions: p.questions,
      };
      if (p.id) {
        // Old answers no longer line up with this set, so those attempts are cleared.
        if (p.reset) check(await admin.from('mock_attempts').delete().eq('test_id', p.id));
        check(await admin.from('mock_tests').update(row).eq('id', p.id));
      } else {
        check(await admin.from('mock_tests').insert({ ...row, series_id: p.series_id, title: p.title, is_free: false, is_published: true, sort_order: 500 }));
      }
    }
    if (remove.length) {
      check(await admin.from('mock_attempts').delete().in('test_id', remove));
      check(await admin.from('mock_tests').delete().in('id', remove));
    }
    return NextResponse.json({ ...summary, applied: true });
  } catch (e: any) {
    console.error('Chapter segregation failed', e?.message);
    return bad(e.message || 'Failed.');
  }
}
