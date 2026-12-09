// Pure logic: makes a second capsule's tests from the first one's, so the two do not look the same.
// Same questions, but in a different order, with the options reordered where that is safe,
// and the mini tests renumbered. Deterministic: copying again gives the same result.
import { isPyqTest } from '@/lib/exams';
import { isChapterTest } from '@/lib/chapters';

export interface CopySource {
  title: string; paper: string; duration_minutes: number; marks_correct: number; marks_wrong: number;
  is_free: boolean; sort_order: number; questions: any[];
}

/** Small seeded random number generator (mulberry32), so a copy can be repeated exactly. */
function rng(seedText: string) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353), (h = (h << 13) | (h >>> 19));
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(list: T[], rand: () => number) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Comprehension chapters (NDA, CDS, AFCAT): their questions share a passage, so they move together.
const PASSAGE_CHAPTERS = new Set(['B7', 'K8', 'T4']);
const mentionsPassage = (q: any) => /\bpassage\b|\bthe (poem|author|extract)\b|\bparagraph\b/i.test(String(q?.q || ''));

/** Consecutive questions on one passage (or one figure set) form a block that is never split. */
export function questionBlocks(questions: any[]) {
  const blocks: any[][] = [];
  questions.forEach((q, i) => {
    const prev = questions[i - 1];
    const sameChapterPassage = prev && q.chapter && q.chapter === prev.chapter && PASSAGE_CHAPTERS.has(q.chapter);
    const untaggedPassage = prev && !q.chapter && mentionsPassage(q) && mentionsPassage(prev);
    if (blocks.length && (sameChapterPassage || untaggedPassage)) blocks[blocks.length - 1].push(q);
    else blocks.push([q]);
  });
  return blocks;
}

/** Options can be reordered only when nothing points at an option by its place or letter. */
export function canShuffleOptions(q: any) {
  const options: string[] = (q.options || []).map(String);
  if (options.length !== 4 || q.answer < 0 || q.answer > 3) return false;
  // The picture shows the options in their printed order.
  if (q.image) return false;
  // Figure questions padded with A-D, or options that are just letters.
  if (options.some((o) => /^\s*\(?[A-Da-d1-4]?\)?\s*$/.test(o))) return false;
  if (options.some((o) => /\babove\b|\bbelow\b|\(\s*[a-dA-D]\s*\)|\boption\s*[a-dA-D1-4]\b|\b(both|neither|either)\b[^,]*\b[a-dA-D]\b/i.test(o))) return false;
  const explain = String(q.explanation || '');
  if (/\(\s*[a-dA-D]\s*\)|\b(option|answer|ans)\s*(is\s*)?[:.\-]?\s*\(?[a-dA-D]\)?(?![a-z])/i.test(explain)) return false;
  return true;
}

export function shuffleQuestion(q: any, rand: () => number) {
  if (!canShuffleOptions(q)) return { ...q };
  const order = shuffle([0, 1, 2, 3], rand);
  return { ...q, options: order.map((k) => q.options[k]), answer: order.indexOf(q.answer) };
}

/** "Mini Mock 7" -> { key: "Mini Mock #", n: 7 } so tests of one family can swap numbers. */
const numbered = (title: string) => {
  const m = /^(.*?)(\d+)(\D*)$/.exec(title);
  return m ? { key: `${m[1]}#${m[3]}`, n: m[2], pre: m[1], post: m[3] } : null;
};

/** The tests for the new capsule. PYQ papers keep their names; mini tests get new numbers. */
export function remixTests(sources: CopySource[], targetId: string) {
  const full = sources.filter((t) => !isChapterTest(t));

  // Renumber each family of mini tests ("Mini Mock 1..20"): the same tests, but a different test behind each number.
  const newTitle = new Map<CopySource, string>();
  const families = new Map<string, CopySource[]>();
  for (const t of full) {
    const n = !isPyqTest(t) && numbered(t.title);
    if (!n) continue;
    if (!families.has(n.key)) families.set(n.key, []);
    families.get(n.key)!.push(t);
  }
  families.forEach((list, key) => {
    if (list.length < 2) return;
    const numbers = list.map((t) => numbered(t.title)!.n);
    const mixed = shuffle(numbers, rng(`${targetId}|titles|${key}`));
    list.forEach((t, i) => {
      const p = numbered(t.title)!;
      newTitle.set(t, `${p.pre}${mixed[i]}${p.post}`);
    });
  });

  return full.map((t) => {
    const rand = rng(`${targetId}|${t.title}`);
    const blocks = shuffle(questionBlocks(t.questions || []), rand);
    // Untagged questions lose their chapter source link; chapter tags travel with each question.
    const questions = blocks.flat().map((q) => {
      const { src, ...rest } = q;
      return shuffleQuestion(rest, rand);
    });
    return { ...t, title: newTitle.get(t) || t.title, questions };
  });
}
