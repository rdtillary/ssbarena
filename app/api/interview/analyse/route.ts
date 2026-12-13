import { NextResponse } from 'next/server';
import { interviewUser } from '@/lib/interview-server';
import { analyseInterview, answered, cleanPiq, MAX_QUESTIONS, type InterviewQuestion } from '@/lib/interview';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Assesses the finished interview on the 15 OLQs and saves the report.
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
  if (!id) return NextResponse.json({ error: 'Interview not found. Please start again.' }, { status: 400 });

  const { data: row } = await admin
    .from('interview_attempts')
    .select('piq, questions, status, report')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();
  if (!row) return NextResponse.json({ error: 'Interview not found. Please start again.' }, { status: 404 });
  if (row.status === 'done' && row.report) return NextResponse.json({ report: row.report });

  const questions = ((row.questions || []) as InterviewQuestion[]).slice(0, MAX_QUESTIONS);
  const answers = questions.map((_, i) => String(body?.answers?.[i] ?? '').slice(0, 4000));
  if (answered(answers) < 3) {
    return NextResponse.json({ error: 'Answer at least 3 questions to get your assessment.' }, { status: 400 });
  }

  try {
    const report = await analyseInterview({ piq: cleanPiq(row.piq), questions, answers });
    const { error } = await admin
      .from('interview_attempts')
      .update({ answers, report, overall: report.overall, status: 'done', finished_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', user.id);
    if (error) console.error('interview report save failed', error.message);
    return NextResponse.json({ report });
  } catch (e: any) {
    console.error('interview analysis failed', e);
    // Keep the answers so the user can retry.
    await admin.from('interview_attempts').update({ answers }).eq('id', id).eq('user_id', user.id);
    return NextResponse.json({ error: 'The assessment could not be completed. Press Retry.' }, { status: 502 });
  }
}
