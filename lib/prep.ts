// The preparation bar: pure scoring, no database.
//
// Nobody can know whether one exact question will come, so the "chance" of a question is the
// weight of its chapter: how many questions that chapter gets in the previous year papers.
//   chapter score = practice done (0..1) x correctness after negative marking (0..1)
//   marks secured = chapter score x questions the chapter gets in the paper x marks per question
// The best score of every chapter is kept, so the bar only ever goes up.
import { CHAPTERS, Chapter, PAPERS, PaperKind } from '@/lib/chapters';

/** What is remembered about one question: latest answer wrong, right only after seeing the answer, right first time, or shown but never answered. */
export const WRONG = 0, FIXED = 1, RIGHT = 2, SHOWN = 3;
export type Seen = Record<string, Record<string, number>>; // chapter code -> question key -> state
export type Best = Record<string, number>; // chapter code -> best score so far, 0..1

export interface ChapterStats {
  bank: Record<string, number>;
  pyqAvg: Record<string, number>;
  papers: Record<PaperKind, number>;
}

export interface PrepChapter {
  code: string; name: string; subject: string; paper: PaperKind;
  expected: number; // questions per paper
  chance: 'High' | 'Medium' | 'Low';
  attempted: number; correct: number; accuracy: number | null;
  target: number; // questions to practise before the chapter can be full
  marks: number; max: number;
  level: 'Strong' | 'Average' | 'Weak' | null; // null: fewer than MIN_FOR_LEVEL questions so far
}

export interface PrepView {
  percent: number; marks: number; max: number;
  attempted: number; correct: number; accuracy: number | null;
  papers: { kind: PaperKind; label: string; percent: number; marks: number; max: number }[];
  chapters: PrepChapter[];
}

export const MIN_FOR_LEVEL = 5;
/** A chapter is fully practised after this many papers' worth of its questions. */
const PAPERS_WORTH = 3;
const MIN_TARGET = 10;

/** Adds one answer. Seeing the answer first (wrong or skipped before) makes a later right answer count half. */
export function nextState(before: number | undefined, answer: number | null | undefined, key: number): number {
  if (answer === null || answer === undefined) return before ?? SHOWN;
  if (answer !== key) return WRONG;
  return before === undefined || before === RIGHT ? RIGHT : FIXED;
}

const chaptersIn = (papers: PaperKind[]) => CHAPTERS.filter((c) => papers.includes(c.paper));

/** Expected questions per paper for every chapter: previous year average, scaled to the paper's size. */
export function chapterWeights(papers: PaperKind[], stats: ChapterStats): Record<string, number> {
  const out: Record<string, number> = {};
  for (const kind of papers) {
    const list = chaptersIn(papers).filter((c) => c.paper === kind);
    const raw = (c: Chapter) => (stats.papers[kind] ? stats.pyqAvg[c.code] || 0 : (c.min + c.max) / 2);
    const total = list.reduce((a, c) => a + raw(c), 0) || 1;
    list.forEach((c) => (out[c.code] = (raw(c) / total) * PAPERS[kind].questions));
  }
  return out;
}

const count = (seen: Record<string, number> | undefined) => {
  const states = Object.values(seen || {});
  const n = (s: number) => states.filter((x) => x === s).length;
  return { wrong: n(WRONG), fixed: n(FIXED), right: n(RIGHT) };
};

const targetOf = (weight: number, bank: number) =>
  Math.max(1, Math.min(bank || Infinity, Math.max(MIN_TARGET, Math.round(weight * PAPERS_WORTH))));

/** The best score per chapter after this practice. Never lower than `best`. */
export function raiseBest(papers: PaperKind[], seen: Seen, best: Best, stats: ChapterStats): Best {
  const weights = chapterWeights(papers, stats);
  const out: Best = { ...best };
  for (const c of chaptersIn(papers)) {
    const { wrong, fixed, right } = count(seen[c.code]);
    const n = wrong + fixed + right;
    if (!n) continue;
    const negative = PAPERS[c.paper].marksWrong / PAPERS[c.paper].marksCorrect;
    const correctness = Math.max(0, (right + fixed / 2 - wrong * negative) / n);
    const practice = Math.min(1, n / targetOf(weights[c.code], stats.bank[c.code] || 0));
    out[c.code] = Math.max(out[c.code] || 0, Math.round(practice * correctness * 10000) / 10000);
  }
  return out;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Everything the bar shows. `floor` is the highest percent already shown, so new weights cannot lower it. */
export function prepView(papers: PaperKind[], seen: Seen, best: Best, stats: ChapterStats, floor = 0): PrepView {
  const weights = chapterWeights(papers, stats);
  const full = papers.map((kind) => ({ kind, max: PAPERS[kind].questions * PAPERS[kind].marksCorrect }));
  const max = full.reduce((a, p) => a + p.max, 0);

  const chapters = chaptersIn(papers).map((c): PrepChapter & { exact: number } => {
    const { wrong, fixed, right } = count(seen[c.code]);
    const attempted = wrong + fixed + right;
    const accuracy = attempted ? Math.round(((right + fixed) / attempted) * 100) : null;
    const w = weights[c.code];
    const mean = PAPERS[c.paper].questions / chaptersIn(papers).filter((x) => x.paper === c.paper).length;
    const chapterMax = w * PAPERS[c.paper].marksCorrect;
    const exact = chapterMax * (best[c.code] || 0);
    return {
      code: c.code, name: c.name, subject: c.subject, paper: c.paper,
      expected: r1(w),
      chance: w >= mean * 1.2 ? 'High' : w >= mean * 0.6 ? 'Medium' : 'Low',
      attempted, correct: right + fixed, accuracy,
      target: targetOf(w, stats.bank[c.code] || 0),
      marks: r1(exact), max: r1(chapterMax), exact,
      level: attempted < MIN_FOR_LEVEL ? null : accuracy! >= 70 ? 'Strong' : accuracy! >= 50 ? 'Average' : 'Weak',
    };
  });

  const sum = (kind?: PaperKind) => chapters.filter((c) => !kind || c.paper === kind).reduce((a, c) => a + c.exact, 0);
  const percent = Math.min(100, Math.max(floor, r1((sum() / max) * 100)));
  const attempted = chapters.reduce((a, c) => a + c.attempted, 0);
  const correct = chapters.reduce((a, c) => a + c.correct, 0);
  return {
    percent,
    marks: Math.round(Math.max(sum(), (percent / 100) * max)),
    max: Math.round(max),
    attempted, correct,
    accuracy: attempted ? Math.round((correct / attempted) * 100) : null,
    papers: full.map((p) => ({
      kind: p.kind, label: PAPERS[p.kind].label, percent: r1((sum(p.kind) / p.max) * 100), marks: Math.round(sum(p.kind)), max: Math.round(p.max),
    })),
    chapters: chapters.map(({ exact, ...c }) => c),
  };
}
