import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { PAPERS, PaperKind, examOf, getChapter, isChapterTest } from '@/lib/chapters';
import { isPyqTest } from '@/lib/exams';

export const dynamic = 'force-dynamic';

const cache = new Map<string, { at: number; body: any }>();

// Counts only: questions per chapter in the chapter bank, and the average per previous year paper.
export async function GET(req: Request) {
  const series = new URL(req.url).searchParams.get('series') || '';
  const hit = cache.get(series);
  if (hit && Date.now() - hit.at < 60_000) return NextResponse.json(hit.body);
  try {
    const { data, error } = await createAdminSupabase()
      .from('mock_tests')
      .select('title, paper, questions')
      .eq('series_id', series)
      .eq('is_published', true);
    if (error) throw new Error(error.message);

    const bank: Record<string, number> = {};
    const pyqSum: Record<string, number> = {};
    const papers: Record<PaperKind, number> = { maths: 0, gat: 0, eng: 0, gk: 0, emaths: 0, afcat: 0 };
    const exam = examOf(series);
    for (const t of data || []) {
      const codes = (t.questions as any[]).map((q) => q.chapter).filter((c) => c && getChapter(c) && PAPERS[getChapter(c)!.paper].exam === exam) as string[];
      if (isChapterTest(t)) {
        codes.forEach((c) => (bank[c] = (bank[c] || 0) + 1));
      } else if (isPyqTest(t) && codes.length >= (t.questions as any[]).length * 0.9) {
        // Only (almost) fully tagged papers count, so the average is not pulled down.
        const kind = getChapter(codes[0])!.paper;
        if (codes.length < PAPERS[kind].questions * 0.83) continue;
        papers[kind]++;
        codes.forEach((c) => (pyqSum[c] = (pyqSum[c] || 0) + 1));
      }
    }
    const pyqAvg: Record<string, number> = {};
    Object.entries(pyqSum).forEach(([c, n]) => (pyqAvg[c] = Math.round((n / papers[getChapter(c)!.paper]) * 10) / 10));
    const body = { bank, pyqAvg, papers };
    cache.set(series, { at: Date.now(), body });
    return NextResponse.json(body);
  } catch (e: any) {
    console.error('Chapter stats failed', e?.message);
    return NextResponse.json({ error: 'Could not load the analysis.' }, { status: 500 });
  }
}
