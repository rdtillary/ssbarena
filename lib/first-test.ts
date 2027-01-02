import { seriesOpen, type SeriesInfo } from '@/lib/exams';

/** The first test a new account gets straight after sign-up. */
export const FIRST_TEST_PATH = '/first-test';
/** A short WAT: enough sentences for a real AI report in about two minutes. */
export const STARTER_WORDS = ['Courage', 'Failure', 'Team', 'Alone', 'Exam'];
/** Sentences of that report a person without Pro sees in full. */
export const STARTER_OPEN_ITEMS = 2;

const EXAMS = ['NDA', 'CDS', 'AFCAT'];

/**
 * Written-exam candidates get the shortest free test of their nearest exam; everyone else gets the
 * short WAT. Any problem falls back to the WAT, so sign-up never waits for long.
 */
export async function firstTestPath(a: { who: string; entry: string }): Promise<string> {
  if (a.who !== 'Preparing for exam' || !EXAMS.includes(a.entry)) return FIRST_TEST_PATH;
  try {
    const res = await fetch('/api/exams', { cache: 'no-store', signal: AbortSignal.timeout(6000) });
    const all: SeriesInfo[] = res.ok ? (await res.json()).series || [] : [];
    const tests = all
      .filter((s) => s.id.startsWith(`${a.entry.toLowerCase()}-`) && seriesOpen(s))
      .sort((x, y) => x.examDate.localeCompare(y.examDate))
      .map((s) => s.tests.filter((t) => t.is_free && t.question_count > 0).sort((x, y) => x.duration_minutes - y.duration_minutes)[0])
      .filter(Boolean);
    if (tests[0]) return `/exams/test/${tests[0].id}?first=1`;
  } catch {}
  return FIRST_TEST_PATH;
}
