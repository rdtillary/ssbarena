import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';
import { getSeries } from '@/lib/exams';
import { examOf, isChapterTest } from '@/lib/chapters';
import { remixTests } from '@/lib/capsule-copy';
import { planSets } from '@/lib/chapter-build';
import { saveChapterSets } from '@/lib/chapter-save';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function loadSeries(admin: any, seriesId: string) {
  const rows: any[] = [];
  for (let from = 0; ; from += 50) {
    const { data, error } = await admin.from('mock_tests').select('*').eq('series_id', seriesId).order('id').range(from, from + 49);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 50) break;
  }
  return rows;
}

/**
 * { from, to }: copies every full test (mini and PYQ) of one capsule into another, remixed
 * (question order, option order, mini test numbers), then builds the new capsule's chapter sets.
 * Tests the target already has (same title) are left alone, so it is safe to run again.
 */
export async function POST(req: Request) {
  if (!(await verifyAdmin())) return bad('Unauthorized', 403);
  const { from, to } = await req.json().catch(() => ({}));
  if (!getSeries(from) || !getSeries(to) || from === to) return bad('Pick two different capsules.');
  if (examOf(from) !== examOf(to)) return bad('Both capsules must be for the same exam (NDA to NDA, CDS to CDS).');

  try {
    const admin = createAdminSupabase();
    const source = (await loadSeries(admin, from)).filter((t) => !isChapterTest(t) && t.is_published);
    if (!source.length) return bad('The source capsule has no published tests.');
    const have = new Set((await loadSeries(admin, to)).map((t) => t.title.trim().toLowerCase()));

    let copied = 0;
    let skipped = 0;
    for (const t of remixTests(source, to)) {
      if (have.has(t.title.trim().toLowerCase())) { skipped++; continue; }
      const { error } = await admin.from('mock_tests').insert({
        series_id: to,
        title: t.title,
        paper: t.paper,
        duration_minutes: t.duration_minutes,
        marks_correct: t.marks_correct,
        marks_wrong: t.marks_wrong,
        is_free: t.is_free,
        is_published: true,
        sort_order: t.sort_order,
        questions: t.questions,
      });
      if (error?.code === '23505') { skipped++; continue; }
      if (error) throw new Error(error.message);
      copied++;
    }

    // Chapter sets for the new capsule, from the chapter tags that came with the questions.
    const target = await loadSeries(admin, to);
    const { plan, remove } = planSets(target.filter((t) => !isChapterTest(t)), target.filter(isChapterTest));
    await saveChapterSets(admin, [], plan, remove);

    return NextResponse.json({ copied, skipped, sets: plan.length });
  } catch (e: any) {
    console.error('Capsule copy failed', e?.message);
    return bad(e.message || 'Copy failed.');
  }
}
