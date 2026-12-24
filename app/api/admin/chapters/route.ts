import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';
import { CHAPTERS, PAPERS, chapterLabel, examOf, geminiPrompt, getChapter, isChapterTest, paperOfTest, promptBody } from '@/lib/chapters';
import { applyCode, planSets } from '@/lib/chapter-build';
import { saveChapterSets as save } from '@/lib/chapter-save';
import { askAI } from '@/lib/olq-ai';
import { forgetExamTests } from '@/lib/exam-server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const AUTO_BATCH = 40;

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

/** Asks the AI to sort the next unsorted questions of one test. */
async function autoTag(admin: any, ids: number[], skip: number[]) {
  const { sources } = await loadAll(admin);
  const todo = sources.filter((t) => (!ids.length || ids.includes(t.id)) && !skip.includes(t.id));
  const untagged = () => todo.reduce((a, t) => a + t.questions.filter((q: any) => !q.chapter).length, 0);
  const test = todo.find((t) => t.questions.some((q: any) => !q.chapter));
  if (!test) return NextResponse.json({ tagged: 0, left: 0 });

  const items = test.questions
    .map((q: any, i: number) => ({ t: test, q, n: i + 1 }))
    .filter((x: any) => !x.q.chapter)
    .slice(0, AUTO_BATCH);
  let raw: string;
  try {
    raw = await askAI('You classify exam questions. Reply with JSON only.', geminiPrompt(promptBody(items), examOf(test.series_id)));
  } catch (e: any) {
    const limited = /\(429\)/.test(e.message);
    return NextResponse.json({ error: String(e.message).slice(0, 300) }, { status: limited ? 429 : 400 });
  }

  // Only the questions that were asked for are accepted; the test is already known.
  const parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1) || '{}');
  const map: Record<string, string> = {};
  for (const e of parsed.tests || [parsed]) {
    for (const [code, spec] of Object.entries(e.map || {})) map[code] = [map[code], String(spec)].filter(Boolean).join(',');
  }
  const reply = [{ ...test, questions: test.questions.map((q: any) => ({ ...q, chapter: undefined })) }];
  applyCode(JSON.stringify({ tests: [{ id: test.id, title: test.title, map }] }), reply);
  const exam = examOf(test.series_id);
  const paper = paperOfTest(exam, test);
  let tagged = 0;
  for (const { n } of items) {
    const code = reply[0].questions[n - 1].chapter;
    if (!code || PAPERS[getChapter(code)!.paper].exam !== exam || (paper && getChapter(code)!.paper !== paper)) continue;
    test.questions[n - 1] = { ...test.questions[n - 1], chapter: code };
    tagged++;
  }
  // Nothing usable: leave this test for now so the others still get sorted.
  if (!tagged) {
    skip.push(test.id);
    return NextResponse.json({ tagged: 0, skip: test.id, left: untagged() - test.questions.filter((q: any) => !q.chapter).length });
  }
  const { error } = await admin.from('mock_tests').update({ questions: test.questions }).eq('id', test.id);
  if (error) throw new Error(error.message);
  return NextResponse.json({ tagged, left: untagged() });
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
        series_id: t.series_id,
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
  forgetExamTests();
  if (!(await verifyAdmin())) return denied();
  const { code, apply, auto, build, ids, skip } = await req.json().catch(() => ({}));
  try {
    const admin = createAdminSupabase();
    if (auto) return await autoTag(admin, Array.isArray(ids) ? ids.map(Number) : [], Array.isArray(skip) ? skip.map(Number) : []);
    if (build) {
      const all = await loadAll(admin);
      const { plan, remove } = planSets(all.sources, all.sets);
      await save(admin, [], plan, remove);
      return NextResponse.json({ sets: plan.length });
    }
    const { sources, sets } = await loadAll(admin);
    const { changed, tagged, warnings } = applyCode(String(code || ''), sources);
    const { plan, remove } = planSets(sources, sets);
    const perChapter = CHAPTERS.map((c) => ({
      name: `${PAPERS[c.paper].exam.toUpperCase()} · ${chapterLabel(c)}`,
      questions: plan.filter((p) => p.chapter.code === c.code).reduce((a, p) => a + p.questions.length, 0),
    })).filter((c) => c.questions);
    const reset = plan.filter((p) => p.reset).length + remove.length;
    const summary = { tagged, tests: changed.size, sets: plan.length, reset, perChapter, warnings };
    if (!apply) return NextResponse.json(summary);
    if (!tagged) return bad('Nothing to apply: no question matched.');

    await save(admin, sources.filter((t) => changed.has(t.id)), plan, remove);
    return NextResponse.json({ ...summary, applied: true });
  } catch (e: any) {
    console.error('Chapter segregation failed', e?.message);
    return bad(e.message || 'Failed.');
  }
}
