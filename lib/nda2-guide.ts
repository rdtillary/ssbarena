import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

// ₹19 guide. No login needed: Razorpay is the record, and guide_students links a purchase to a
// site account when there is one. A paid payment id is turned
// into an access token (payment id + HMAC) kept in a cookie; the payment id alone can restore it.
export { NDA2_GUIDE_PRICE_INR } from './nda2-guide-path';
import { NDA2_GUIDE_PRICE_INR } from './nda2-guide-path';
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
  // pay_… = a Razorpay payment; gift_… = a free link the admin made; cap_… = included with an NDA capsule.
  if (!/^(pay|gift|cap)_[A-Za-z0-9]{6,40}$/.test(id)) return null;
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

const last10 = (v?: string | null) => {
  const d = String(v || '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : null;
};

/** The signed-in site user, or null. Never throws. */
export async function currentSiteUser(): Promise<{ id: string; email: string | null } | null> {
  try {
    const { createServerSupabase } = await import('@/lib/supabase/server');
    const { data } = await createServerSupabase().auth.getUser();
    return data.user ? { id: data.user.id, email: data.user.email ?? null } : null;
  } catch {
    return null;
  }
}

/**
 * Records a buyer once, and links the purchase to their site account: the signed-in user,
 * plus the email and mobile they gave Razorpay (so signing in later with either finds it).
 * Never throws: a missing table must not block the guide.
 */
export async function registerGuideStudent(paymentId: string, extra: { userId?: string | null; email?: string | null; phone?: string | null } = {}) {
  try {
    const { createAdminSupabase } = await import('@/lib/supabase/admin');
    const admin = createAdminSupabase();
    await admin.from('guide_students').upsert({ payment_id: paymentId }, { onConflict: 'payment_id', ignoreDuplicates: true });
    const patch: Record<string, string> = {};
    if (extra.userId) patch.user_id = extra.userId;
    if (extra.email) patch.email = extra.email.trim().toLowerCase();
    const phone = last10(extra.phone);
    if (phone) patch.phone = phone;
    if (Object.keys(patch).length) await admin.from('guide_students').update(patch).eq('payment_id', paymentId);
  } catch (e) {
    console.error('Guide student not recorded', e);
  }
}

/** Email and mobile the buyer typed into Razorpay checkout. */
export async function razorpayBuyerContact(rzp: any, paymentId: string) {
  try {
    const p: any = await rzp.payments.fetch(paymentId);
    return { email: p?.email || null, phone: p?.contact || null };
  } catch {
    return { email: null, phone: null };
  }
}

/**
 * The guide purchase that belongs to this site account: bought while signed in, or bought with
 * the same email, or the same mobile (mobile sign-ups log in as <digits>@phone…). Null if none.
 */
export async function guidePaymentForUser(user: { id: string; email: string | null }): Promise<string | null> {
  try {
    const { createAdminSupabase } = await import('@/lib/supabase/admin');
    const { PHONE_DOMAIN } = await import('@/lib/login-id');
    const admin = createAdminSupabase();
    const email = (user.email || '').toLowerCase();
    const ors = [`user_id.eq.${user.id}`];
    if (email.endsWith(`@${PHONE_DOMAIN}`)) {
      const phone = last10(email.split('@')[0]);
      if (phone) ors.push(`phone.eq.${phone}`);
    } else if (/^[^\s@,()]+@[^\s@,()]+$/.test(email)) {
      ors.push(`email.eq.${email}`);
    }
    const { data } = await admin
      .from('guide_students')
      .select('payment_id, user_id')
      .or(ors.join(','))
      .order('created_at', { ascending: true })
      .limit(1);
    const row = data?.[0];
    if (!row) return await capsuleGuideForUser(admin, user);
    if (!row.user_id) await admin.from('guide_students').update({ user_id: user.id }).eq('payment_id', row.payment_id);
    return row.payment_id as string;
  } catch {
    return null;
  }
}

/** NDA capsules that include the guide for free (bonusGuide in lib/exams.ts). */
export const GUIDE_CAPSULES = ['nda-1-2027', 'nda-2-2027'];

/** The guide id given to a capsule owner: one per account, so their mentor chat stays the same. */
export const capsuleGuideId = (userId: string) => `cap_${userId.replace(/-/g, '')}`;

/**
 * The guide comes free with either NDA capsule (and with anything that opens one: Lifetime,
 * a running SSB Pack subscription, a coaching batch). Records the account in guide_students
 * so the mentor chat and the admin inbox know them, then returns its cap_ id. Null if not owned.
 */
async function capsuleGuideForUser(admin: any, user: { id: string; email: string | null }): Promise<string | null> {
  try {
    const { ownsSeries } = await import('@/lib/exam-server');
    let owns = false;
    for (const id of GUIDE_CAPSULES) if (!owns) owns = await ownsSeries(admin, user.id, id).catch(() => false);
    if (!owns) return null;
    const id = capsuleGuideId(user.id);
    const { PHONE_DOMAIN } = await import('@/lib/login-id');
    const mail = (user.email || '').toLowerCase();
    const byPhone = mail.endsWith(`@${PHONE_DOMAIN}`);
    await registerGuideStudent(id, { userId: user.id, email: byPhone ? null : mail || null, phone: byPhone ? mail.split('@')[0] : null });
    return id;
  } catch {
    return null;
  }
}

/** Links an already-unlocked purchase to the signed-in account, if it has no account yet. */
export async function linkGuideToUser(paymentId: string, userId: string) {
  try {
    const { createAdminSupabase } = await import('@/lib/supabase/admin');
    await createAdminSupabase().from('guide_students').update({ user_id: userId }).eq('payment_id', paymentId).is('user_id', null);
  } catch {
    /* table or column missing: ignore */
  }
}

/** The buyer's row (name), or null if not recorded. */
export async function guideStudent(admin: any, paymentId: string): Promise<{ name: string | null } | null> {
  const { data } = await admin.from('guide_students').select('name').eq('payment_id', paymentId).maybeSingle();
  return data ? { name: data.name } : null;
}
