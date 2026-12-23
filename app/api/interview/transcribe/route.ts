import { NextResponse } from 'next/server';
import { interviewUser } from '@/lib/interview-server';
import { flat, STT_PROMPT, sttConfigured, transcribe } from '@/lib/speech-analysis';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_BYTES = 12 * 1024 * 1024;

// Turns one spoken interview answer into text.
export async function POST(req: Request) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!sttConfigured()) return NextResponse.json({ error: 'Voice answers are not set up yet. Please type your answer.' }, { status: 503 });
  const { user } = await interviewUser();
  if (!user) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid upload.' }, { status: 400 });
  }
  const audio = form.get('audio');
  if (!(audio instanceof File) || audio.size < 2000) return NextResponse.json({ text: '' });
  if (audio.size > MAX_BYTES) return NextResponse.json({ error: 'Recording too long. Keep each answer under 5 minutes.' }, { status: 400 });

  try {
    const stt = await transcribe(audio, apiKey, STT_PROMPT, { timed: false });
    const segments: any[] = Array.isArray(stt.segments) ? stt.segments : [];
    let text = segments.length
      ? segments.filter((s) => !(s.no_speech_prob > 0.6)).map((s) => String(s.text || '').trim()).join(' ')
      : String(stt.text || '');
    text = text.replace(/\s+/g, ' ').trim();
    if (/^(thank you|thanks for watching|bye|you)\W*$/i.test(text) || flat(text).startsWith(flat(STT_PROMPT).slice(0, 40))) text = '';
    return NextResponse.json({ text });
  } catch (e: any) {
    console.error('interview transcribe failed', e);
    return NextResponse.json({ error: e?.message || 'Could not transcribe. Please try again or type.' }, { status: 502 });
  }
}
