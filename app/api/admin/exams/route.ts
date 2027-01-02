import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';
import { getSeries } from '@/lib/exams';
import { examOf, getChapter, PAPERS } from '@/lib/chapters';
import { forgetExamTests } from '@/lib/exam-server';

export const dynamic = 'force-dynamic';

const denied = () => NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
const bad = (error: string) => NextResponse.json({ error }, { status: 400 });
const chapterFor = (code: unknown, seriesId: string) => {
  const c = typeof code === 'string' && code.trim() ? getChapter(code.trim().toUpperCase()) : null;
  return c && PAPERS[c.paper].exam === examOf(seriesId) ? c : null;
};

export async function GET() {
  if (!(await verifyAdmin())) return denied();
  const admin = createAdminSupabase();
  const { data, error } = await admin
    .from('mock_tests')
    .select('id, series_id, title, paper, duration_minutes, question_count, is_free, is_published')
    .order('series_id')
    .order('sort_order')
    .order('id');
  if (error) return bad(error.message);
  const { count } = await admin.from('exam_purchases').select('user_id', { count: 'exact', head: true });
  return NextResponse.json({ tests: data, sales: count || 0 });
}

// Imports one test from JSON. Imported tests are published immediately.
export async function POST(req: Request) {
  forgetExamTests();
  if (!(await verifyAdmin())) return denied();
  const t = await req.json().catch(() => null);
  if (!t) return bad('The file is not valid JSON.');
  if (!getSeries(t.series_id)) return bad('Unknown series_id.');
  if (getSeries(t.series_id)!.testsFrom) return bad(`Add the test to ${getSeries(t.series_id)!.testsFrom}; the OTA capsule shows it too.`);
  if (!String(t.title || '').trim()) return bad('title is missing.');
  const duration = Number(t.duration_minutes);
  if (!Number.isInteger(duration) || duration < 1) return bad('duration_minutes must be a whole number.');
  const right = Number(t.marks_correct);
  const wrong = Number(t.marks_wrong);
  if (!(right > 0) || !(wrong >= 0)) return bad('marks_correct / marks_wrong are invalid.');
  if (!Array.isArray(t.questions) || !t.questions.length) return bad('questions is empty.');

  const questions = [];
  for (let i = 0; i < t.questions.length; i++) {
    const q = t.questions[i];
    const text = String(q?.q ?? q?.question ?? q?.text ?? '').trim();

    // Options: an array, or an object keyed A-D / a-d / 1-4.
    let opts: unknown[] = [];
    const rawOpts = q?.options ?? q?.choices;
    if (Array.isArray(rawOpts)) opts = rawOpts;
    else if (rawOpts && typeof rawOpts === 'object') {
      const o = rawOpts as Record<string, unknown>;
      const pick = (k: string, n: number) => o[k] ?? o[k.toLowerCase()] ?? o[String(n)];
      opts = ['A', 'B', 'C', 'D'].map((k, n) => pick(k, n + 1));
    }
    // Figure questions may have empty or missing options/text: pad them so the test still imports, and the picture can be added later.
    if (opts.length <= 4) while (opts.length < 4) opts.push('');
    const options = opts.map((o, k) => String(o ?? '').trim() || 'ABCD'[k] || '');

    // Answer: A-D in any common spelling ("b", "(B)", "Option B", "B)"), 1-4, 0-3, or the option's own text.
    const raw = String(q?.answer ?? q?.correct ?? q?.correct_answer ?? '').trim();
    let answer = -1;
    const letter = /^(?:option\s*)?\(?([A-Da-d])\)?[.):]?(?:\s|$)/i.exec(raw);
    if (letter) answer = 'ABCD'.indexOf(letter[1].toUpperCase());
    else if (/^[1-4]$/.test(raw)) answer = Number(raw) - 1;
    else if (raw) answer = options.findIndex((o) => o.toLowerCase() === raw.toLowerCase());

    // An answer of * (or ?, none, bonus) means the key gives no single answer: stored as -1 and left out of the marking.
    if (/^[*?]$|^(none|dropped|bonus)$/i.test(raw)) answer = -1;
    else if (answer < 0) answer = -2;
    if (options.length !== 4 || answer === -2) {
      const why = [
        options.length !== 4 ? `${options.length} options found (need 4)` : '',
        answer === -2 ? `answer "${raw}" is not A, B, C or D` : '',
      ].filter(Boolean).join('; ');
      return bad(`Question ${i + 1}: ${why}.`);
    }
    questions.push({
      q: text || '(Figure-based question: see the picture)',
      options,
      answer,
      explanation: String(q.explanation || ''),
      image: q.image ? String(q.image) : null,
      // A chapter code from the import (CDS K1-R9, NDA A1-J9) is kept when it belongs to this exam.
      ...(chapterFor(q?.chapter, t.series_id) ? { chapter: String(q.chapter).trim().toUpperCase() } : {}),
    });
  }

  const { error } = await createAdminSupabase().from('mock_tests').insert({
    series_id: t.series_id,
    title: String(t.title).trim(),
    paper: String(t.paper || 'Mathematics'),
    duration_minutes: duration,
    marks_correct: right,
    marks_wrong: wrong,
    is_free: Boolean(t.is_free),
    is_published: true,
    sort_order: Number(t.sort_order) || 100,
    questions,
  });
  if (error?.code === '23505') return NextResponse.json({ success: true, skipped: true, count: questions.length });
  if (error) return bad(error.message);
  return NextResponse.json({ success: true, count: questions.length });
}

export async function PATCH(req: Request) {
  forgetExamTests();
  if (!(await verifyAdmin())) return denied();
  const { id, is_free, is_published, images } = await req.json().catch(() => ({}));

  // Bulk question images: { id, images: { "3": "https://...", "7": "https://..." } } (keys are 1-based question numbers).
  if (images && typeof images === 'object') {
    const admin = createAdminSupabase();
    const { data: test, error: readErr } = await admin.from('mock_tests').select('questions').eq('id', Number(id) || 0).single();
    if (readErr || !test) return bad(readErr?.message || 'Test not found.');
    const questions = Array.isArray(test.questions) ? [...test.questions] : [];
    let applied = 0;
    for (const [num, url] of Object.entries(images as Record<string, unknown>)) {
      const i = Number(num) - 1;
      if (!Number.isInteger(i) || i < 0 || i >= questions.length || typeof url !== 'string') continue;
      questions[i] = { ...questions[i], image: url };
      applied++;
    }
    const { error: upErr } = await admin.from('mock_tests').update({ questions }).eq('id', Number(id));
    if (upErr) return bad(upErr.message);
    return NextResponse.json({ success: true, applied, total: questions.length });
  }
  const patch: Record<string, boolean> = {};
  if (typeof is_free === 'boolean') patch.is_free = is_free;
  if (typeof is_published === 'boolean') patch.is_published = is_published;
  const { error } = await createAdminSupabase().from('mock_tests').update(patch).eq('id', Number(id) || 0);
  if (error) return bad(error.message);
  return NextResponse.json({ success: true });
}

export async function DELETE(req: Request) {
  forgetExamTests();
  if (!(await verifyAdmin())) return denied();
  const { id } = await req.json().catch(() => ({}));
  const { error } = await createAdminSupabase().from('mock_tests').delete().eq('id', Number(id) || 0);
  if (error) return bad(error.message);
  return NextResponse.json({ success: true });
}
