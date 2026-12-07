// Chapter list and approximate per-paper weightage (number of questions) for NDA.
// Maths paper: 120 questions. GAT paper: 150 questions.

export type PaperKind = 'maths' | 'gat';
export interface Chapter { code: string; name: string; subject: string; paper: PaperKind; min: number; max: number }
export interface Subject { name: string; paper: PaperKind; min: number; max: number; chapters: Chapter[] }

const subject = (paper: PaperKind, name: string, min: number, max: number, rows: [string, string, number, number][]): Subject => ({
  paper, name, min, max,
  chapters: rows.map(([code, n, lo, hi]) => ({ code, name: n, subject: name, paper, min: lo, max: hi })),
});

export const SUBJECTS: Subject[] = [
  subject('maths', 'Mathematics', 120, 120, [
    ['A1', 'Algebra', 20, 25], ['A2', 'Matrices & Determinants', 10, 15], ['A3', 'Vectors', 5, 7], ['A4', 'Trigonometry', 20, 25],
    ['A5', 'Differential Calculus', 10, 15], ['A6', 'Integral Calculus', 10, 15], ['A7', '2D Geometry', 10, 12], ['A8', '3D Geometry', 5, 7],
    ['A9', 'Statistics', 5, 15], ['A10', 'Probability', 5, 10], ['A11', 'Miscellaneous', 5, 10],
  ]),
  subject('gat', 'English', 50, 50, [
    ['B1', 'Spotting Errors', 10, 10], ['B2', 'Antonyms', 5, 10], ['B3', 'Synonyms', 5, 10], ['B4', 'Ordering of Sentences', 5, 10],
    ['B5', 'Idioms & Phrases', 5, 10], ['B6', 'Fill in the Blanks', 5, 10], ['B7', 'Comprehension', 5, 10],
  ]),
  subject('gat', 'Physics', 20, 25, [
    ['C1', 'Mechanics', 5, 8], ['C2', 'Gravitation', 1, 2], ['C3', 'Properties of Matter', 2, 5], ['C4', 'Heat & Thermodynamics', 2, 5],
    ['C5', 'Waves & Oscillations', 2, 5], ['C6', 'Optics', 4, 7], ['C7', 'Electricity & Magnetism', 5, 8], ['C8', 'Modern Physics', 2, 5],
  ]),
  subject('gat', 'Chemistry', 15, 20, [
    ['D1', 'Basic Concepts & Atomic Structure', 5, 7], ['D2', 'Carbon & its Compounds', 2, 5], ['D3', 'Metals & Non-metals', 2, 5],
    ['D4', 'Acids, Bases, Salts & Redox', 2, 4], ['D5', 'Important Chemical Compounds', 5, 8],
  ]),
  subject('gat', 'Biology', 8, 12, [['E1', 'Zoology', 5, 7], ['E2', 'Botany', 3, 5]]),
  subject('gat', 'Geography', 10, 20, [['F1', 'World & Physical Geography', 10, 16], ['F2', 'Indian Geography', 5, 10]]),
  subject('gat', 'History', 10, 15, [['G1', 'Ancient India', 2, 4], ['G2', 'Medieval India', 2, 4], ['G3', 'Modern India', 7, 10], ['G4', 'World History', 2, 4]]),
  subject('gat', 'Polity', 5, 10, [['H1', 'Polity', 5, 10]]),
  subject('gat', 'Economics', 0, 5, [['I1', 'Economics', 0, 5]]),
  subject('gat', 'Current Affairs', 5, 10, [['J1', 'Current Affairs', 5, 10]]),
];

export const CHAPTERS: Chapter[] = SUBJECTS.flatMap((s) => s.chapters);
export const getChapter = (code: string) => CHAPTERS.find((c) => c.code === code);

export const CHAPTER_PREFIX = 'Chapter-wise · ';
export const SET_SIZE = 30;
export const isChapterTest = (t: { title: string }) => t.title.startsWith(CHAPTER_PREFIX);
export const setTitle = (c: Chapter, n: number) =>
  `${CHAPTER_PREFIX}${c.paper === 'gat' && c.subject !== c.name ? `${c.subject}: ` : ''}${c.name} · Set ${String(n).padStart(2, '0')}`;
export const parseSetTitle = (title: string) => {
  const m = /^Chapter-wise · (.+) · Set (\d+)$/.exec(title);
  if (!m) return null;
  const c = CHAPTERS.find((x) => setTitle(x, Number(m[2])) === title);
  return c ? { chapter: c, set: Number(m[2]) } : null;
};

/** The question list inside the prompt, with long questions shortened. */
export function promptBody(items: { t: { id: number; title: string; paper: string }; q: { q: string; options: string[] }; n: number }[]) {
  let last = 0;
  return items
    .map(({ t, q, n }) => {
      const head = t.id === last ? '' : `\n### id ${t.id} | title: ${t.title} | paper: ${t.paper}\n`;
      last = t.id;
      const text = q.q.replace(/\s+/g, ' ');
      // Long questions keep their start and end; options are only needed when the question says little.
      const short = text.length > 200 ? `${text.slice(0, 70)} … ${text.slice(-120)}` : text;
      const options = text.length < 90 ? ` [${q.options.map((o) => o.slice(0, 30)).join(' / ')}]` : '';
      return `${head}${n}. ${short}${options}`;
    })
    .join('\n');
}

/** The prompt pasted into Gemini. `body` is the list of tests (with questions, if exported). */
export function geminiPrompt(body: string) {
  const list = SUBJECTS.map((s) => `${s.name}: ${s.chapters.map((c) => `${c.code}=${c.name}`).join('; ')}`).join('\n');
  return `You are classifying UPSC NDA questions into chapters.

CHAPTER CODES (use only these):
${list}

RULES
1. Classify EVERY question listed below, and only those. Each question number gets exactly one code.
2. Maths papers use only A codes. GAT papers use only B to J codes.
3. Judge by the question's content, not by its position in the paper.
4. Maths: if nothing fits, use A11. GAT: choose the closest chapter (general knowledge / defence / sports / awards = J1).
5. Use the question numbers exactly as shown. Never invent, renumber or skip. "…" means the text was shortened.
6. Copy each test's title and id exactly as given.
7. If you do not have the actual questions of a test, do NOT guess: leave that test out and tell me its name.

OUTPUT: only one JSON code block, nothing else, in exactly this shape:
{"ssb_chapters":1,"tests":[{"id":12,"title":"Exact test title","map":{"A1":"1-5,9","A4":"6-8,10"}}]}

TESTS
${body}`;
}
