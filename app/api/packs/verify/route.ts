import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { currentUser } from '@/lib/exam-server';
import { claimPackOrder, packCookie, packToken } from '@/lib/pack-server';
import { recordCommission } from '@/lib/referral';

export const runtime = 'nodejs';

// Confirms a pack payment. Works without sign-in: the paid order is remembered in a cookie and
// unlocked when the buyer signs in (or right away if they already are).
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = body || {};
  if (![orderId, paymentId, signature].every((v) => typeof v === 'string' && v)) {
    return NextResponse.json({ error: 'Missing payment details' }, { status: 400 });
  }
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) return NextResponse.json({ error: 'Payments are not configured on the server.' }, { status: 500 });

  const expected = crypto.createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 });
  }

  const admin = createAdminSupabase();
  const { data: order } = await admin
    .from('payment_orders')
    .select('user_id, plan, amount_paise')
    .eq('razorpay_order_id', orderId)
    .maybeSingle();
  if (!order || !order.plan?.startsWith('pack:')) {
    return NextResponse.json({ error: 'This payment is not for a pack.' }, { status: 400 });
  }
  const user = await currentUser();
  if (order.user_id && order.user_id !== user?.id) {
    return NextResponse.json({ error: 'Order does not belong to this account' }, { status: 403 });
  }

  const { data: claimed } = await admin
    .from('payment_orders')
    .update({ status: 'paid', razorpay_payment_id: paymentId })
    .eq('razorpay_order_id', orderId)
    .or('status.is.null,status.neq.paid')
    .select('user_id');

  let unlocked = false;
  if (user) {
    unlocked = await claimPackOrder(admin, user.id, orderId);
    if (claimed && claimed.length > 0) await recordCommission(admin, user.id, paymentId, order.amount_paise);
  }
  const res = NextResponse.json({ success: true, unlocked });
  res.cookies.set(packCookie(packToken(orderId)));
  return res;
}
