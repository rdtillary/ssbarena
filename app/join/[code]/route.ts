import { NextResponse } from 'next/server';
import { INVITE_COOKIE, isInviteCode, normalizeInviteCode } from '@/lib/friend-referral';

export const runtime = 'nodejs';

// A friend's invite link: remember the code for 30 days, then open the home page with the invite banner.
export async function GET(req: Request, { params }: { params: { code: string } }) {
  const code = normalizeInviteCode(params.code);
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || new URL(req.url).host;
  const proto = req.headers.get('x-forwarded-proto') || 'https';
  if (!isInviteCode(code)) return NextResponse.redirect(`${proto}://${host}/`);

  const res = NextResponse.redirect(`${proto}://${host}/?invite=${code}`);
  res.cookies.set(INVITE_COOKIE, code, {
    maxAge: 60 * 60 * 24 * 30,
    path: '/',
    sameSite: 'lax',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
  });
  return res;
}
