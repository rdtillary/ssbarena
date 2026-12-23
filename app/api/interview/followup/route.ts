import { NextResponse } from 'next/server';
import { interviewUser } from '@/lib/interview-server';
import { plainAnswer } from '@/lib/transcript-clean';
import { cleanPiq, generateFollowups, MAX_QUESTIONS, type InterviewQuestion } from '@/lib/interview';

export const runtime = 'nodejs';
export const maxDuration = 60;

// The IO's cross-questions on what the candidate just said.
export async function POST(req: Request) {
  const { user, admin } = await interviewUser();
  if (!user) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const id = typeof body?.id === 'string' ? body.id : null;
  const index = Number(body?.index);
  const answer = plainAnswer(String(body?.answer || '')).slice(0, 4000);
  if (!id || !Number.isInteger(index) || answer.trim().split(/\s+/).length < 5) return NextResponse.json({ questions: [] });

  const { data: row } = await admin
    .from('interview_attempts')
    .select('piq, questions, status')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();
  if (!row || row.status !== 'started') return NextResponse.json({ questions: [] });
  const questions = (row.questions || []) as InterviewQuestion[];
  const asked = questions[index];
  if (!asked || questions.length >= MAX_QUESTIONS) return NextResponse.json({ questions: [] });

  try {
    const extra = await generateFollowups({
      piq: cleanPiq(row.piq),
      question: asked.q,
      answer,
      planned: questions.slice(index + 1).map((q) => q.q),
    });
    if (!extra.length) return NextResponse.json({ questions: [] });
    const next = [...questions.slice(0, index + 1), ...extra, ...questions.slice(index + 1)].slice(0, MAX_QUESTIONS);
    await admin.from('interview_attempts').update({ questions: next }).eq('id', id).eq('user_id', user.id);
    return NextResponse.json({ questions: next });
  } catch (e: any) {
    console.error('interview followup failed', e);
    return NextResponse.json({ questions: [] });
  }
}
