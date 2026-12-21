import { NextResponse } from 'next/server';
import { recordError } from '@/lib/ops';

export const runtime = 'nodejs';

// Browser errors from components/ErrorReporter.tsx. At most 300 an hour are kept per server.
let windowStart = Date.now();
let inWindow = 0;

export async function POST(req: Request) {
  if (Date.now() - windowStart > 3600_000) {
    windowStart = Date.now();
    inWindow = 0;
  }
  if (++inWindow > 300) return new NextResponse(null, { status: 204 });
  try {
    const body = await req.json();
    const message = String(body?.message || '').slice(0, 400);
    const page = String(body?.page || '').replace(/\?.*$/, '').slice(0, 120);
    if (message) recordError('browser', `${message} @ ${page}`);
  } catch {}
  return new NextResponse(null, { status: 204 });
}
