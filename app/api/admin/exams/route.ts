import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';
import { getSeries } from '@/lib/exams';

export const dynamic = 'force-dynamic';

const denied = () => NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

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
  if (!(await verifyAdmin())) return denied();
  const t = await req.json().catch(() => null);
  if (!t) return bad('The file is not valid JSON.');
  if (!getSeries(t.series_id)) return bad('Unknown series_id.');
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
    const answer = ['A', 'B', 'C', 'D'].indexOf(String(q?.answer || '').trim().toUpperCase());
    const text = String(q?.q || '').trim();
    if ((!text && !q?.image) || !Array.isArray(q?.options) || q.options.length !== 4 || answer < 0) {
      return bad(`Question ${i + 1}: needs q (or image), exactly 4 options and answer A, B, C or D.`);
    }
    questions.push({
      q: text,
      options: q.options.map((o: unknown) => String(o)),
      answer,
      explanation: String(q.explanation || ''),
      image: q.image ? String(q.image) : null,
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
  if (error) return bad(error.message);
  return NextResponse.json({ success: true, count: questions.length });
}

export async function PATCH(req: Request) {
  if (!(await verifyAdmin())) return denied();
  const { id, is_free, is_published } = await req.json().catch(() => ({}));
  const patch: Record<string, boolean> = {};
  if (typeof is_free === 'boolean') patch.is_free = is_free;
  if (typeof is_published === 'boolean') patch.is_published = is_published;
  const { error } = await createAdminSupabase().from('mock_tests').update(patch).eq('id', Number(id) || 0);
  if (error) return bad(error.message);
  return NextResponse.json({ success: true });
}

export async function DELETE(req: Request) {
  if (!(await verifyAdmin())) return denied();
  const { id } = await req.json().catch(() => ({}));
  const { error } = await createAdminSupabase().from('mock_tests').delete().eq('id', Number(id) || 0);
  if (error) return bad(error.message);
  return NextResponse.json({ success: true });
}
