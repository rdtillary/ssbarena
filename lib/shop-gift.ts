import { SHOP_LIVE } from '@/lib/shop';
import type { ShopOrder } from '@/lib/shop-server';

/**
 * A free T-shirt for the next 10 people who buy the Lifetime Pass (offer started 26 Dec 2026).
 *
 * Each free shirt is a ₹0 row in shop_orders, numbered 01 to 10. The order number is the primary key,
 * so an eleventh can never exist, and razorpay_order_id ("gift:<the pass's order>") is unique, so one
 * purchase gives one shirt. The row stays "created" until the buyer picks a design and gives an address.
 */
export const GIFT_COUNT = 10;
const GIFT_START = '2026-12-26T08:50:00Z';
const slot = (n: number) => `ssbfreetee${String(n).padStart(2, '0')}`;

export async function giftsLeft(admin: any): Promise<number> {
  if (!SHOP_LIVE) return 0;
  const { data, error } = await admin.from('shop_orders').select('order_no').eq('total_inr', 0).limit(GIFT_COUNT);
  return error ? 0 : GIFT_COUNT - data.length;
}

export async function giftOf(admin: any, userId: string): Promise<ShopOrder | null> {
  const { data } = await admin.from('shop_orders').select('*').eq('user_id', userId).eq('total_inr', 0).limit(1);
  return data?.[0] || null;
}

/** Keeps a free shirt for this Lifetime purchase if one is left. Safe to call again. */
export async function reserveGift(admin: any, userId: string, passOrderId: string): Promise<boolean> {
  if (!SHOP_LIVE) return false;
  const { data: pass } = await admin.from('payment_orders').select('plan, status, created_at, user_id').eq('razorpay_order_id', passOrderId).maybeSingle();
  if (!pass || pass.plan !== 'lifetime' || pass.status !== 'paid' || pass.user_id !== userId || new Date(pass.created_at) < new Date(GIFT_START)) return false;
  for (let n = 1; n <= GIFT_COUNT; n++) {
    if (await giftOf(admin, userId)) return true;
    const { error } = await admin.from('shop_orders').insert({
      order_no: slot(n), user_id: userId, items: [], subtotal_inr: 0, delivery_inr: 0, total_inr: 0,
      name: '', phone: '', email: '', address: '', city: '', state: '', pincode: '', razorpay_order_id: `gift:${passOrderId}`,
    });
    if (!error) return true;
    if (error.code !== '23505') throw new Error(error.message); // 23505: this number is taken, try the next
  }
  return Boolean(await giftOf(admin, userId));
}

/** For a buyer whose shirt could not be kept at the moment of payment. */
export async function reserveMissedGift(admin: any, userId: string) {
  const { data } = await admin.from('payment_orders').select('razorpay_order_id').eq('user_id', userId).eq('plan', 'lifetime').eq('status', 'paid').gt('created_at', GIFT_START).limit(1);
  return data?.[0] ? reserveGift(admin, userId, data[0].razorpay_order_id) : false;
}
