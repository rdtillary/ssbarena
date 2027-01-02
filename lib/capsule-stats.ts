// Chapter counts of one capsule (server only). The database counts and sends only the chapter
// codes, not the questions, and the answer is kept for an hour: this runs on every capsule visit.
import { PAPERS, PaperKind, examOf, getChapter, isChapterTest } from '@/lib/chapters';
import { isPyqTest, testsSource } from '@/lib/exams';
import type { ChapterStats } from '@/lib/prep';

const HOUR = 60 * 60_000;
const memo = globalThis as { __capsuleStats?: Map<string, { at: number; stats: ChapterStats }> };

/** Questions per chapter in the chapter bank, and the average per previous year paper. */
export async function capsuleStats(admin: any, seriesId: string): Promise<ChapterStats> {
  const series = testsSource(seriesId); // an OTA capsule shows the English and GK part of the IMA one
  const cache = (memo.__capsuleStats ||= new Map());
  const hit = cache.get(series);
  if (hit && Date.now() - hit.at < HOUR) return hit.stats;

  const { data, error } = await admin.rpc('capsule_chapter_codes', { p_series: series });
  if (error) throw new Error(error.message);

  const bank: Record<string, number> = {};
  const pyqSum: Record<string, number> = {};
  const papers: Record<PaperKind, number> = { maths: 0, gat: 0, eng: 0, gk: 0, emaths: 0, afcat: 0 };
  const exam = examOf(series);
  for (const t of (data || []) as { title: string; paper: string; codes: (string | null)[] }[]) {
    const codes = t.codes.filter((c) => c && getChapter(c) && PAPERS[getChapter(c)!.paper].exam === exam) as string[];
    if (isChapterTest(t)) {
      codes.forEach((c) => (bank[c] = (bank[c] || 0) + 1));
    } else if (isPyqTest(t) && codes.length && codes.length >= t.codes.length * 0.9) {
      // Only (almost) fully tagged papers count, so the average is not pulled down.
      const kind = getChapter(codes[0])!.paper;
      if (codes.length < PAPERS[kind].questions * 0.83) continue;
      papers[kind]++;
      codes.forEach((c) => (pyqSum[c] = (pyqSum[c] || 0) + 1));
    }
  }
  const pyqAvg: Record<string, number> = {};
  Object.entries(pyqSum).forEach(([c, n]) => (pyqAvg[c] = Math.round((n / papers[getChapter(c)!.paper]) * 10) / 10));
  const stats = { bank, pyqAvg, papers };
  cache.set(series, { at: Date.now(), stats });
  return stats;
}
