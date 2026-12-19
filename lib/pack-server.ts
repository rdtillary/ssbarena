import { getPack } from '@/lib/packs';
import { hasLifetime } from '@/lib/exam-server';

/** Lifetime Pass holders own every pack. */
export async function ownsPack(admin: any, userId: string, packId: string) {
  if (await hasLifetime(admin, userId)) return true;
  const { data, error } = await admin
    .from('pack_purchases')
    .select('user_id')
    .eq('user_id', userId)
    .eq('pack_id', packId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data);
}

/** Unlocks a pack for an order, once. Safe to call again (verify route and webhook both call it). */
export async function grantPack(admin: any, userId: string, orderId: string, packId: string) {
  const pack = getPack(packId);
  if (!pack) throw new Error(`Unknown pack: ${packId}`);

  const { data: order, error: orderErr } = await admin
    .from('payment_orders')
    .select('granted_at, amount_paise')
    .eq('razorpay_order_id', orderId)
    .single();
  if (orderErr) throw new Error(orderErr.message);
  if (order.granted_at) return;

  const { error } = await admin.from('pack_purchases').upsert(
    { user_id: userId, pack_id: packId, razorpay_order_id: orderId, amount_paise: order.amount_paise },
    { onConflict: 'user_id,pack_id' }
  );
  if (error) throw new Error(error.message);

  await admin.from('payment_orders').update({ granted_at: new Date().toISOString() }).eq('razorpay_order_id', orderId);
}

// ---- Buying without an account ----------------------------------------------------------
// A guest pays first. A signed cookie (order id + HMAC) remembers the paid order, and it is
// attached to the account the buyer signs in with. The order row stays the record of payment.
import crypto from 'crypto';
import { cookies } from 'next/headers';

export const PACK_COOKIE = 'packc';
const secret = () => process.env.GUIDE_TOKEN_SECRET || process.env.RAZORPAY_KEY_SECRET || '';
const sign = (orderId: string) =>
  crypto.createHmac('sha256', secret()).update(`pack:${orderId}`).digest('base64url').slice(0, 32);

export const packToken = (orderId: string) => `${orderId}.${sign(orderId)}`;

export function readPackToken(token?: string | null): string | null {
  if (!token || !secret()) return null;
  const i = token.lastIndexOf('.');
  if (i < 1) return null;
  const id = token.slice(0, i);
  if (!/^order_[A-Za-z0-9]{6,40}$/.test(id)) return null;
  const a = Buffer.from(token.slice(i + 1));
  const b = Buffer.from(sign(id));
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? id : null;
}

export const packCookie = (token: string) => ({
  name: PACK_COOKIE,
  value: token,
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 60 * 60 * 24 * 400,
});

/** Gives a paid, unclaimed pack order to this account (once) and unlocks the pack. */
export async function claimPackOrder(admin: any, userId: string, orderId: string): Promise<boolean> {
  const { data: order } = await admin
    .from('payment_orders')
    .select('user_id, plan, status')
    .eq('razorpay_order_id', orderId)
    .maybeSingle();
  if (!order || !order.plan?.startsWith('pack:') || order.status !== 'paid') return false;
  if (order.user_id && order.user_id !== userId) return false; // already someone else's
  if (!order.user_id) {
    await admin.from('payment_orders').update({ user_id: userId }).eq('razorpay_order_id', orderId).is('user_id', null);
  }
  await grantPack(admin, userId, orderId, order.plan.slice(5));
  return true;
}

/** If this browser holds a paid-order cookie, claim it for the signed-in user. */
export async function claimFromCookie(admin: any, userId: string) {
  const orderId = readPackToken(cookies().get(PACK_COOKIE)?.value);
  if (!orderId) return;
  try {
    await claimPackOrder(admin, userId, orderId);
  } catch (e: any) {
    console.error('Claiming pack order failed', e?.message);
  }
}

/** True when this browser paid as a guest and has not signed in yet. */
export const hasPendingPack = () => Boolean(readPackToken(cookies().get(PACK_COOKIE)?.value));
