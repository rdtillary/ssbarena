import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';
import { buildSeriesSets, copyCapsule, loadSeries } from '@/lib/capsule-ops';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// CDS previous year papers that ship with the site (data/cds/*.json). They go into CDS 1 2027,
// and CDS 2 2027 gets the same tests remixed.
const DIR = path.join(process.cwd(), 'data', 'cds');
const FIRST = 'cds-1-2027';
const SECOND = 'cds-2-2027';

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function bundled() {
  const names = (await fs.readdir(DIR).catch(() => [] as string[])).filter((f) => f.endsWith('.json')).sort().reverse();
  return Promise.all(names.map(async (f) => JSON.parse(await fs.readFile(path.join(DIR, f), 'utf8'))));
}

export async function GET() {
  if (!(await verifyAdmin())) return bad('Unauthorized', 403);
  try {
    const tests = await bundled();
    const have = new Set((await loadSeries(createAdminSupabase(), FIRST)).map((t) => t.title.trim().toLowerCase()));
    return NextResponse.json({
      tests: tests.map((t) => ({ title: t.title, questions: t.questions.length, loaded: have.has(t.title.trim().toLowerCase()) })),
    });
  } catch (e: any) {
    return bad(e.message || 'Failed.');
  }
}

export async function POST() {
  if (!(await verifyAdmin())) return bad('Unauthorized', 403);
  try {
    const admin = createAdminSupabase();
    const have = new Set((await loadSeries(admin, FIRST)).map((t) => t.title.trim().toLowerCase()));
    let added = 0;
    for (const t of await bundled()) {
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
    console.error('Bundled CDS import failed', e?.message);
    return bad(e.message || 'Import failed.');
  }
}
