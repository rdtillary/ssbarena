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
