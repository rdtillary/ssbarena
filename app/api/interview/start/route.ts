import { NextResponse } from 'next/server';
import { checkAiCap, countAiUse } from '@/lib/ai-cap';
import { interviewUser } from '@/lib/interview-server';
import { cleanPiq, FREE_INTERVIEWS, generateQuestions, missingPiq } from '@/lib/interview';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Takes the PIQ, makes the IO's questions and opens an interview row.
export async function POST(req: Request) {
  const { user, admin, isPro } = await interviewUser();
  if (!user) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const piq = cleanPiq(body?.piq);
  const missing = missingPiq(piq);
  if (missing.length) return NextResponse.json({ error: `Please fill: ${missing.join(', ')}.` }, { status: 400 });

  // Free users get one interview; Pro users are unlimited.
  const { count, error: countError } = await admin
    .from('interview_attempts')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id);
  if (countError) {
    console.error('interview count failed', countError.message);
    return NextResponse.json({ error: 'AI interview is being set up. Please try again in a little while.' }, { status: 503 });
  }
  if (!isPro && (count || 0) >= FREE_INTERVIEWS) {
    return NextResponse.json(
      { error: 'Your free AI interview is used. Upgrade to Pro for unlimited interviews.', needPro: true },
      { status: 403 }
    );
  }

  const cap = await checkAiCap(req);
  if (!cap.ok) return NextResponse.json({ error: cap.message, capped: true }, { status: 429 });

  let questions;
  try {
    questions = await generateQuestions(piq);
    await countAiUse(cap);
  } catch (e: any) {
    console.error('interview questions failed', e);
    return NextResponse.json({ error: 'Could not prepare your interview. Please try again.' }, { status: 502 });
  }

  const { data, error } = await admin
    .from('interview_attempts')
    .insert({ user_id: user.id, piq, questions, status: 'started' })
    .select('id')
    .single();
  if (error || !data) {
    console.error('interview save failed', error?.message);
    return NextResponse.json({ error: 'Could not start your interview. Please try again.' }, { status: 500 });
  }
  return NextResponse.json({ id: data.id, questions });
}
