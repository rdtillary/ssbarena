import { NextResponse } from 'next/server';
import { presignGet, r2Configured } from '@/lib/r2';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Recordings in a private bucket (Backblaze B2): send the player to a short-lived signed link,
// so the audio downloads straight from the bucket and not through this server.
export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> | { key: string[] } }) {
  const { key: parts } = await params;
  const key = (parts || []).map((p) => decodeURIComponent(p)).join('/');
  if (!r2Configured() || !key.startsWith('narration-audio/') || key.split('/').some((p) => !p || p === '..')) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  const res = NextResponse.redirect(presignGet(key, 6 * 3600), 302);
  res.headers.set('Cache-Control', 'private, max-age=18000');
  return res;
}
