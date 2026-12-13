import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

// ₹19 guide. No login and no database: Razorpay is the record. A paid payment id is turned
// into an access token (payment id + HMAC) kept in a cookie; the payment id alone can restore it.
export const NDA2_GUIDE_PRICE_INR = 19;
export const NDA2_GUIDE_PRODUCT = 'nda2-2027-class11-guide';
export const NDA2_GUIDE_COOKIE = 'nda2g';
export const NDA2_GUIDE_PDF_NAME = 'SSB-Arena-NDA-2-2027-Class-11-Plan.pdf';

const secret = () => process.env.GUIDE_TOKEN_SECRET || process.env.RAZORPAY_KEY_SECRET || '';

const sign = (paymentId: string) =>
  crypto.createHmac('sha256', secret()).update(`${NDA2_GUIDE_PRODUCT}:${paymentId}`).digest('base64url').slice(0, 32);

export function guideToken(paymentId: string) {
  return `${paymentId}.${sign(paymentId)}`;
}

/** The payment id inside a valid token, else null. */
export function readGuideToken(token?: string | null): string | null {
  if (!token || !secret()) return null;
  const i = token.lastIndexOf('.');
  if (i < 1) return null;
  const id = token.slice(0, i);
  // pay_… = a Razorpay payment; gift_… = a free link the admin made.
  if (!/^(pay|gift)_[A-Za-z0-9]{6,40}$/.test(id)) return null;
  const a = Buffer.from(token.slice(i + 1));
  const b = Buffer.from(sign(id));
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? id : null;
}

export const guideCookie = (token: string) => ({
  name: NDA2_GUIDE_COOKIE,
  value: token,
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 60 * 60 * 24 * 400,
});

const dir = () => path.join(process.cwd(), 'content', 'nda2-guide');
export const readGuideHtml = () => fs.readFileSync(path.join(dir(), 'guide.html'), 'utf8');
export const readGuideCss = () => fs.readFileSync(path.join(dir(), 'guide.css'), 'utf8');
export const readGuidePdf = () => fs.readFileSync(path.join(dir(), NDA2_GUIDE_PDF_NAME));

export function razorpayClient() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Razorpay = require('razorpay');
  return { keyId, rzp: new Razorpay({ key_id: keyId, key_secret: keySecret }) };
}

/** True when this Razorpay order was made for the guide and is fully paid. */
export async function isPaidGuideOrder(rzp: any, orderId: string) {
  const order: any = await rzp.orders.fetch(orderId);
  return order?.notes?.product === NDA2_GUIDE_PRODUCT && order.amount_paid >= NDA2_GUIDE_PRICE_INR * 100;
}

/** Records a buyer once. Never throws: a missing table must not block the guide. */
export async function registerGuideStudent(paymentId: string) {
  try {
    const { createAdminSupabase } = await import('@/lib/supabase/admin');
    await createAdminSupabase().from('guide_students').upsert({ payment_id: paymentId }, { onConflict: 'payment_id', ignoreDuplicates: true });
  } catch (e) {
    console.error('Guide student not recorded', e);
  }
}

/** The buyer's row (name), or null if not recorded. */
export async function guideStudent(admin: any, paymentId: string): Promise<{ name: string | null } | null> {
  const { data } = await admin.from('guide_students').select('name').eq('payment_id', paymentId).maybeSingle();
  return data ? { name: data.name } : null;
}
