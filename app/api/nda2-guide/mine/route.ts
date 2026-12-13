import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { NDA2_GUIDE_COOKIE, currentSiteUser, guidePaymentForUser, linkGuideToUser, readGuideToken } from '@/lib/nda2-guide';
import { NDA2_GUIDE_PATH } from '@/lib/nda2-guide-path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Does the signed-in account own the ₹19 guide? Used for the "Your NDA 2 plan" card.
export async function GET() {
  const user = await currentSiteUser();
  if (!user) return NextResponse.json({ owned: false });
  // Paid in this browser, then signed in (Google sign-in lands on the home page): link it now.
  const fromCookie = readGuideToken(cookies().get(NDA2_GUIDE_COOKIE)?.value);
  if (fromCookie) await linkGuideToUser(fromCookie, user.id);
  const paymentId = fromCookie || (await guidePaymentForUser(user));
  return NextResponse.json(paymentId ? { owned: true, href: NDA2_GUIDE_PATH } : { owned: false });
}
