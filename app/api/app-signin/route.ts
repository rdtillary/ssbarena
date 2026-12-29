import { NextResponse } from 'next/server';
import { redeem } from '@/lib/app-signin-codes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// The app sends the 6-digit number shown in Chrome and gets Google's one-time code back.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const number = String(body?.number ?? '').replace(/\D/g, '');
  if (number.length !== 6) return NextResponse.json({ error: 'wrong' }, { status: 400 });
  const from =
    req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const code = redeem(number, from);
  if (code === 'blocked') return NextResponse.json({ error: 'blocked' }, { status: 429 });
  if (!code) return NextResponse.json({ error: 'wrong' }, { status: 404 });
  return NextResponse.json({ code }, { headers: { 'Cache-Control': 'no-store' } });
}
