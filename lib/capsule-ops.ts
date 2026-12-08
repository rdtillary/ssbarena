// Server-only capsule operations shared by the admin routes.
import { isChapterTest } from '@/lib/chapters';
import { remixTests } from '@/lib/capsule-copy';
import { planSets } from '@/lib/chapter-build';
import { saveChapterSets } from '@/lib/chapter-save';

export async function loadSeries(admin: any, seriesId: string) {
  const rows: any[] = [];
  for (let from = 0; ; from += 50) {
    const { data, error } = await admin.from('mock_tests').select('*').eq('series_id', seriesId).order('id').range(from, from + 49);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 50) break;
  }
  return rows;
}

/** Rebuilds one capsule's chapter sets from the chapter tags on its full tests. */
export async function buildSeriesSets(admin: any, seriesId: string) {
  const rows = await loadSeries(admin, seriesId);
  const { plan, remove } = planSets(rows.filter((t) => !isChapterTest(t)), rows.filter(isChapterTest));
  await saveChapterSets(admin, [], plan, remove);
  return plan.length;
}

/**
 * Copies every published full test (mini and PYQ) of one capsule into another, remixed
 * (question order, option order, mini test numbers), then builds the target's chapter sets.
 * Tests the target already has (same title) are left alone, so it is safe to run again.
 */
export async function copyCapsule(admin: any, from: string, to: string) {
  const source = (await loadSeries(admin, from)).filter((t) => !isChapterTest(t) && t.is_published);
  if (!source.length) throw new Error('The source capsule has no published tests.');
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
  return { copied, skipped, sets: await buildSeriesSets(admin, to) };
}
