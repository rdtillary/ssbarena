import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';
import { buildSeriesSets, copyCapsule, loadSeries } from '@/lib/capsule-ops';
import { forgetExamTests } from '@/lib/exam-server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Previous year papers that ship with the site (data/<exam>/*.json). Each exam's papers go into its
// first capsule, and the second capsule gets the same tests remixed. Question images live in public/pyq/.
const GROUPS = {
  cds: { label: 'CDS', first: 'cds-1-2027', second: 'cds-2-2027' },
  afcat: { label: 'AFCAT', first: 'afcat-1-2027', second: 'afcat-2-2027' },
  nda: { label: 'NDA', first: 'nda-1-2027', second: 'nda-2-2027' },
} as const;
type Group = keyof typeof GROUPS;

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function bundled(exam: Group) {
  const dir = path.join(process.cwd(), 'data', exam);
  const names = (await fs.readdir(dir).catch(() => [] as string[])).filter((f) => f.endsWith('.json')).sort().reverse();
  return Promise.all(names.map(async (f) => JSON.parse(await fs.readFile(path.join(dir, f), 'utf8'))));
}

export async function GET() {
  if (!(await verifyAdmin())) return bad('Unauthorized', 403);
  try {
    const admin = createAdminSupabase();
    const groups = [];
    for (const exam of Object.keys(GROUPS) as Group[]) {
      const tests = await bundled(exam);
      if (!tests.length) continue;
      const have = new Set((await loadSeries(admin, GROUPS[exam].first)).map((t) => t.title.trim().toLowerCase()));
      groups.push({
        exam, label: GROUPS[exam].label, first: GROUPS[exam].first, second: GROUPS[exam].second,
        tests: tests.map((t) => ({ title: t.title, questions: t.questions.length, loaded: have.has(t.title.trim().toLowerCase()) })),
      });
    }
    return NextResponse.json({ groups });
  } catch (e: any) {
    return bad(e.message || 'Failed.');
  }
}

export async function POST(req: Request) {
  forgetExamTests();
  if (!(await verifyAdmin())) return bad('Unauthorized', 403);
  const exam = ((await req.json().catch(() => ({}))).exam || 'cds') as Group;
  if (!GROUPS[exam]) return bad('Unknown exam.');
  const { first: FIRST, second: SECOND } = GROUPS[exam];
  try {
    const admin = createAdminSupabase();
    const have = new Set((await loadSeries(admin, FIRST)).map((t) => t.title.trim().toLowerCase()));
    let added = 0;
    for (const t of await bundled(exam)) {
      if (have.has(t.title.trim().toLowerCase())) continue;
      const { error } = await admin.from('mock_tests').insert({
        series_id: FIRST,
        title: t.title,
        paper: t.paper,
        duration_minutes: t.duration_minutes,
        marks_correct: t.marks_correct,
        marks_wrong: t.marks_wrong,
        is_free: Boolean(t.is_free),
        is_published: true,
        sort_order: t.sort_order,
        questions: t.questions.map((q: any) => ({
          q: q.q,
          options: q.options,
          answer: q.answer === '*' ? -1 : 'ABCD'.indexOf(q.answer),
          explanation: q.explanation || '',
          image: q.image || null,
          chapter: q.chapter,
        })),
      });
      if (error && error.code !== '23505') throw new Error(error.message);
      if (!error) added++;
    }
    const sets = await buildSeriesSets(admin, FIRST);
    const copy = await copyCapsule(admin, FIRST, SECOND);
    return NextResponse.json({ added, sets, copied: copy.copied, sets2: copy.sets });
  } catch (e: any) {
    console.error('Bundled import failed', exam, e?.message);
    return bad(e.message || 'Import failed.');
  }
}
