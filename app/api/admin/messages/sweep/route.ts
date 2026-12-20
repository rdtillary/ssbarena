import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/admin-auth';
import { sweepUnanswered } from '@/lib/ask-server';
import { askAiConfigured, askAiStatus } from '@/lib/ask-ai';

export const runtime = 'nodejs';
export const maxDuration = 300;

// Admin: reply to every "Ask Anything" chat whose last message is still from the user.
export async function POST() {
  if (!(await verifyAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  const result = await sweepUnanswered({ force: true });
  return NextResponse.json({ ...result, ai: askAiConfigured(), aiStatus: askAiStatus });
}

export async function GET() {
  if (!(await verifyAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  return NextResponse.json({ ai: askAiConfigured() });
}
