// Keeps each student's preparation record for a capsule (table exam_prep, server only).
import { createHash } from 'crypto';
import { PAPERS, examOf, getChapter } from '@/lib/chapters';
import { capsuleHasTest, capsulePapers, testsSource } from '@/lib/exams';
import { finishAttempt } from '@/lib/exam-server';
import { capsuleStats } from '@/lib/capsule-stats';
import { Best, PrepView, Seen, nextState, prepView, raiseBest } from '@/lib/prep';

/**
 * The same question has the same key in every test and capsule, whatever the order of its options.
 * Must match capsule_question_key() in supabase/migrations/20261225_exam_prep.sql.
 */
export function questionKey(q: any) {
  const options = (q.options || []).map(String).sort((a: string, b: string) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
  return createHash('md5').update([q.q || '', q.image || '', ...options].join('\u0001')).digest('hex').slice(0, 10);
}

/** Time for a last save to arrive before an abandoned test is closed. */
const ABANDONED_MS = 2 * 60_000;

/** Adds one submitted attempt to `seen`. */
async function addAttempt(admin: any, seen: Seen, attempt: any, test: any) {
  const exam = examOf(test.series_id);
  const keys: string[] = test.questions.map(questionKey);
  // Older tests have questions without a chapter; theirs are in capsule_question_tags.
  const missing = keys.filter((_, i) => !test.questions[i].chapter);
  const tags = new Map<string, string>();
  if (missing.length) {
    const { data, error } = await admin.from('capsule_question_tags').select('key, chapter').in('key', missing);
    if (error) throw new Error(error.message);
    (data || []).forEach((t: any) => tags.set(t.key, t.chapter));
  }
  test.questions.forEach((q: any, i: number) => {
    if (q.answer < 0) return; // no single right answer
    const code: string | undefined = q.chapter || tags.get(keys[i]);
    const chapter = code ? getChapter(code) : undefined;
    if (!code || !chapter || PAPERS[chapter.paper].exam !== exam) return;
    const list = (seen[code] ||= {});
    list[keys[i]] = nextState(list[keys[i]], attempt.answers?.[i], q.answer);
  });
}

/**
 * Brings the record up to date with every finished test and returns the bar.
 * Each attempt is counted once, so this can run any number of times: after a submit, on every
 * capsule visit, and for tests taken before the bar existed. Tests left open past their time
 * are closed here with the answers that were saved.
 */
export async function syncPrep(admin: any, userId: string, seriesId: string): Promise<{ prep: PrepView; before: number }> {
  const papers = capsulePapers(seriesId);
  const stats = await capsuleStats(admin, seriesId);

  for (let tries = 0; tries < 4; tries++) {
    const [{ data: row, error }, { data: attempts, error: aErr }] = await Promise.all([
      admin.from('exam_prep').select('seen, best, counted, percent, version').eq('user_id', userId).eq('series_id', seriesId).maybeSingle(),
      admin
        .from('mock_attempts')
        .select('id, submitted_at, ends_at, mock_tests!inner(series_id, title, paper)')
        .eq('user_id', userId)
        .eq('mock_tests.series_id', testsSource(seriesId))
        .order('id', { ascending: false })
        .limit(1000),
    ]);
    if (error || aErr) throw new Error((error || aErr).message);

    const seen: Seen = row?.seen || {};
    const before = Number(row?.percent || 0);
    const counted = new Set<number>((row?.counted || []).map(Number));
    const pending = (attempts || [])
      .filter((a: any) => capsuleHasTest(seriesId, a.mock_tests))
      .filter((a: any) => !counted.has(a.id) && (a.submitted_at || Date.now() > new Date(a.ends_at).getTime() + ABANDONED_MS))
      .map((a: any) => a.id)
      .sort((a: number, b: number) => a - b)
      .slice(0, 50);
    if (!pending.length) return { prep: prepView(papers, seen, row?.best || {}, stats, before), before };

    // One at a time: a row carries a whole paper.
    for (const id of pending) {
      const { data: attempt, error: e1 } = await admin.from('mock_attempts').select('*').eq('id', id).maybeSingle();
      if (e1) throw new Error(e1.message);
      counted.add(id);
      if (!attempt || (!attempt.submitted_at && !Object.keys(attempt.answers || {}).length)) continue; // opened, nothing answered
      const { data: test, error: e2 } = await admin.from('mock_tests').select('*').eq('id', attempt.test_id).single();
      if (e2) throw new Error(e2.message);
      await addAttempt(admin, seen, await finishAttempt(admin, attempt, test), test);
    }

    const best: Best = raiseBest(papers, seen, row?.best || {}, stats);
    const prep = prepView(papers, seen, best, stats, before);
    const next = {
      seen, best, counted: Array.from(counted), percent: prep.percent, attempted: prep.attempted, correct: prep.correct,
      version: (row?.version || 0) + 1, updated_at: new Date().toISOString(),
    };
    // Two tabs may save at once: only the one that read the latest version wins, the other tries again.
    if (row) {
      const { data: saved, error: e } = await admin
        .from('exam_prep').update(next).eq('user_id', userId).eq('series_id', seriesId).eq('version', row.version).select('version');
      if (e) throw new Error(e.message);
      if (saved?.length) return { prep, before };
    } else {
      const { error: e } = await admin.from('exam_prep').insert({ user_id: userId, series_id: seriesId, ...next });
      if (!e) return { prep, before };
      if (e.code !== '23505') throw new Error(e.message);
    }
  }
  throw new Error('Preparation record is busy');
}
