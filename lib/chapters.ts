// Chapter list and approximate per-paper weightage (number of questions), for NDA, CDS and AFCAT.
// NDA: Maths 120 questions, GAT 150. CDS: English 120, General Knowledge 120, Elementary Maths 100. AFCAT: one paper of 100.

export type ExamKind = 'nda' | 'cds' | 'afcat';
export type PaperKind = 'maths' | 'gat' | 'eng' | 'gk' | 'emaths' | 'afcat';
export interface Chapter { code: string; name: string; subject: string; paper: PaperKind; min: number; max: number }
export interface Subject { name: string; paper: PaperKind; min: number; max: number; chapters: Chapter[] }

/** Each paper: its exam, name, size and the marking used for its chapter sets. */
export const PAPERS: Record<PaperKind, {
  exam: ExamKind; label: string; questions: number; minutesPerQ: number; marksCorrect: number; marksWrong: number; bySubject: boolean;
}> = {
  maths: { exam: 'nda', label: 'Mathematics', questions: 120, minutesPerQ: 1.25, marksCorrect: 2.5, marksWrong: 0.8333, bySubject: false },
  gat: { exam: 'nda', label: 'GAT', questions: 150, minutesPerQ: 1, marksCorrect: 4, marksWrong: 1.3333, bySubject: true },
  eng: { exam: 'cds', label: 'English', questions: 120, minutesPerQ: 1, marksCorrect: 0.8333, marksWrong: 0.2778, bySubject: false },
  gk: { exam: 'cds', label: 'General Knowledge', questions: 120, minutesPerQ: 1, marksCorrect: 0.8333, marksWrong: 0.2778, bySubject: true },
  emaths: { exam: 'cds', label: 'Elementary Maths', questions: 100, minutesPerQ: 1.2, marksCorrect: 1, marksWrong: 0.3333, bySubject: false },
  afcat: { exam: 'afcat', label: 'AFCAT', questions: 100, minutesPerQ: 1.2, marksCorrect: 3, marksWrong: 1, bySubject: true },
};
export const papersOf = (exam: ExamKind) => (Object.keys(PAPERS) as PaperKind[]).filter((k) => PAPERS[k].exam === exam);
/** nda-1-2027 -> nda, cds-2-2027 -> cds, afcat-1-2027 -> afcat. */
export const examOf = (seriesId: string): ExamKind => (/^cds/i.test(seriesId) ? 'cds' : /^afcat/i.test(seriesId) ? 'afcat' : 'nda');

/** Which paper a test belongs to, from its paper name and title. */
export function paperOfTest(exam: ExamKind, t: { title: string; paper: string }): PaperKind | null {
  const name = `${t.paper} ${t.title}`;
  if (exam === 'afcat') return 'afcat';
  if (exam === 'nda') return /math/i.test(name) ? 'maths' : /\bgat\b|general ability|english/i.test(name) ? 'gat' : null;
  return /math/i.test(name) ? 'emaths' : /\bgk\b|general knowledge|general studies/i.test(name) ? 'gk' : /english/i.test(name) ? 'eng' : null;
}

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
  // CDS (codes K to R, so they never clash with NDA codes).
  subject('eng', 'English', 120, 120, [
    ['K1', 'Spotting Errors', 15, 20], ['K2', 'Sentence Improvement', 10, 15], ['K3', 'Synonyms', 8, 10], ['K4', 'Antonyms', 8, 10],
    ['K5', 'Ordering of Sentences', 10, 15], ['K6', 'Ordering of Words', 5, 10], ['K7', 'Fill in the Blanks', 15, 20],
    ['K8', 'Reading Comprehension', 15, 20], ['K9', 'Idioms & Phrases', 3, 8], ['KR', 'Sentence Relationship (S1, S2)', 0, 10], ['KG', 'Parts of Speech', 0, 10], ['KW', 'Word Usage & Confusables', 0, 15],
  ]),
  subject('gk', 'History', 18, 25, [['L1', 'Ancient India', 3, 6], ['L2', 'Medieval India', 3, 6], ['L3', 'Modern India', 10, 14], ['L4', 'World History', 1, 3]]),
  subject('gk', 'Geography', 15, 22, [['M1', 'World & Physical Geography', 8, 12], ['M2', 'Indian Geography', 7, 10]]),
  subject('gk', 'Polity', 10, 15, [['N1', 'Polity', 10, 15]]),
  subject('gk', 'Economics', 8, 12, [['O1', 'Economics', 8, 12]]),
  subject('gk', 'Physics', 8, 12, [['P1', 'Physics', 8, 12]]),
  subject('gk', 'Chemistry', 6, 10, [['P2', 'Chemistry', 6, 10]]),
  subject('gk', 'Biology', 8, 12, [['P3', 'Biology', 8, 12]]),
  subject('gk', 'Current Affairs & Defence', 15, 25, [['Q1', 'Current Affairs', 8, 15], ['Q2', 'Defence', 5, 10]]),
  subject('emaths', 'Elementary Maths', 100, 100, [
    ['R1', 'Number System', 8, 12], ['R2', 'HCF, LCM & Simplification', 4, 8], ['R3', 'Percentage, Profit & Interest', 8, 12],
    ['R4', 'Ratio, Time & Work, Speed', 8, 12], ['R5', 'Algebra', 10, 15], ['R6', 'Trigonometry', 8, 12],
    ['R7', 'Geometry', 12, 18], ['R8', 'Mensuration', 10, 14], ['R9', 'Statistics', 5, 8],
  ]),
  // AFCAT (codes S to V): General Awareness, Verbal Ability, Numerical Ability, Reasoning & Military Aptitude.
  subject('afcat', 'General Awareness', 20, 25, [
    ['S1', 'History & Culture', 3, 6], ['S2', 'Geography', 2, 5], ['S3', 'Polity & Economy', 2, 5], ['S4', 'Science', 3, 6],
    ['S5', 'Defence', 3, 6], ['S6', 'Current Affairs, Sports & Awards', 3, 8],
  ]),
  subject('afcat', 'Verbal Ability', 25, 30, [
    ['T1', 'Error Spotting & Sentence Improvement', 3, 6], ['T2', 'Synonyms & Antonyms', 4, 8], ['T3', 'Fill in the Blanks & Cloze Test', 4, 10],
    ['T4', 'Reading Comprehension', 4, 8], ['T5', 'Idioms, One-word & Analogies', 4, 8], ['T6', 'Sentence Ordering', 0, 4],
  ]),
  subject('afcat', 'Numerical Ability', 15, 20, [
    ['U1', 'Number System & Simplification', 2, 5], ['U2', 'Percentage, Profit & Interest', 3, 6], ['U3', 'Ratio, Average & Mixture', 2, 5],
    ['U4', 'Time, Work, Speed & Distance', 2, 5], ['U5', 'Mensuration & Others', 0, 4],
  ]),
  subject('afcat', 'Reasoning & Military Aptitude', 30, 35, [
    ['V1', 'Verbal Reasoning', 10, 18], ['V2', 'Figure Reasoning (Non-verbal)', 10, 18], ['V3', 'Spatial Ability', 3, 8],
  ]),
];

export const CHAPTERS: Chapter[] = SUBJECTS.flatMap((s) => s.chapters);
export const getChapter = (code: string) => CHAPTERS.find((c) => c.code === code);

export const CHAPTER_PREFIX = 'Chapter-wise · ';
export const SET_SIZE = 30;
export const isChapterTest = (t: { title: string }) => t.title.startsWith(CHAPTER_PREFIX);
export const chaptersOf = (exam: ExamKind) => CHAPTERS.filter((c) => PAPERS[c.paper].exam === exam);
export const subjectsOf = (paper: PaperKind) => SUBJECTS.filter((s) => s.paper === paper);
/** "English: Spotting Errors" where a paper has several subjects, else just the chapter. */
export const chapterLabel = (c: Chapter) => (PAPERS[c.paper].bySubject && c.subject !== c.name ? `${c.subject}: ${c.name}` : c.name);
export const setTitle = (c: Chapter, n: number) => `${CHAPTER_PREFIX}${chapterLabel(c)} · Set ${String(n).padStart(2, '0')}`;
/** Titles can repeat across exams (NDA and CDS both have Trigonometry), so the exam decides. */
export const parseSetTitle = (title: string, exam: ExamKind) => {
  const m = /^Chapter-wise · (.+) · Set (\d+)$/.exec(title);
  if (!m) return null;
  const c = chaptersOf(exam).find((x) => setTitle(x, Number(m[2])) === title);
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
export function geminiPrompt(body: string, exam: ExamKind = 'nda') {
  const list = SUBJECTS.filter((s) => PAPERS[s.paper].exam === exam)
    .map((s) => `${s.name} (${PAPERS[s.paper].label} paper): ${s.chapters.map((c) => `${c.code}=${c.name}`).join('; ')}`)
    .join('\n');
  const rules = exam === 'afcat'
    ? `2. Use only S to V codes.
3. Judge by the question's content, not by its position in the paper.
4. General awareness: choose the closest (armed forces, exercises, aircraft, weapons = S5; awards / sports / persons in news = S6). Reasoning with figures = V2.`
    : exam === 'nda'
    ? `2. Maths papers use only A codes. GAT papers use only B to J codes.
3. Judge by the question's content, not by its position in the paper.
4. Maths: if nothing fits, use A11. GAT: choose the closest chapter (general knowledge / defence / sports / awards = J1).`
    : `2. English papers use only K codes. General Knowledge papers use only L to Q codes. Elementary Maths papers use only R codes.
3. Judge by the question's content, not by its position in the paper.
4. GK: choose the closest chapter (awards / sports / persons in news = Q1; armed forces, exercises, weapons = Q2). Maths: if nothing fits, use R1.`;
  return `You are classifying ${exam === 'afcat' ? 'IAF' : 'UPSC'} ${exam.toUpperCase()} questions into chapters.

CHAPTER CODES (use only these):
${list}

RULES
1. Classify EVERY question listed below, and only those. Each question number gets exactly one code.
${rules}
5. Use the question numbers exactly as shown. Never invent, renumber or skip. "…" means the text was shortened.
6. Copy each test's title and id exactly as given.
7. If you do not have the actual questions of a test, do NOT guess: leave that test out and tell me its name.

OUTPUT: only one JSON code block, nothing else, in exactly this shape:
{"ssb_chapters":1,"tests":[{"id":12,"title":"Exact test title","map":{"A1":"1-5,9","A4":"6-8,10"}}]}

TESTS
${body}`;
}
