import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { grantLifetime, grantProPeriod } from '@/lib/pro';
import { grantExam } from '@/lib/exam-server';
import { grantPack } from '@/lib/pack-server';
import { giftOf } from '@/lib/shop-gift';
import { recordCommission } from '@/lib/referral';

export async function POST(req: Request) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body || {};

  if (
    typeof razorpay_order_id !== 'string' ||
    typeof razorpay_payment_id !== 'string' ||
    typeof razorpay_signature !== 'string' ||
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    return NextResponse.json({ error: 'Missing payment details' }, { status: 400 });
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    return NextResponse.json({ error: 'Payments are not configured on the server.' }, { status: 500 });
  }

  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const a = Buffer.from(expectedSignature);
  const b = Buffer.from(razorpay_signature);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 });
  }

  const supabase = createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return NextResponse.json({ error: 'Please sign in first' }, { status: 401 });
  }

  const admin = createAdminSupabase();

  // Only the user who created this order may claim the pass it paid for.
  const { data: order } = await admin
    .from('payment_orders')
    .select('user_id, plan, amount_paise')
    .eq('razorpay_order_id', razorpay_order_id)
    .single();
  if (!order || order.user_id !== auth.user.id) {
    return NextResponse.json({ error: 'Order does not belong to this account' }, { status: 403 });
  }

  // Mark paid and grant Pro only once per order (the webhook may also arrive).
  const { data: claimed } = await admin
    .from('payment_orders')
    .update({ status: 'paid', razorpay_payment_id })
    .eq('razorpay_order_id', razorpay_order_id)
    .or('status.is.null,status.neq.paid')
    .select('user_id');

  if (order.plan === 'lifetime') {
    await grantLifetime(admin, auth.user.id, razorpay_order_id);
    await recordCommission(admin, auth.user.id, razorpay_payment_id, order.amount_paise);
    const gift = await giftOf(admin, auth.user.id).catch(() => null);
    return NextResponse.json({ success: true, freeShirt: gift?.status === 'created' });
  } else if (order.plan?.startsWith('exam:')) {
    await grantExam(admin, auth.user.id, razorpay_order_id, order.plan.slice(5));
    await recordCommission(admin, auth.user.id, razorpay_payment_id, order.amount_paise);
  } else if (order.plan?.startsWith('pack:')) {
    await grantPack(admin, auth.user.id, razorpay_order_id, order.plan.slice(5));
    await recordCommission(admin, auth.user.id, razorpay_payment_id, order.amount_paise);
  } else if (order.plan?.startsWith('months:')) {
    if (claimed && claimed.length > 0) {
      await grantProPeriod(admin, auth.user.id, Number(order.plan.slice(7)));
      await recordCommission(admin, auth.user.id, razorpay_payment_id, order.amount_paise);
    }
  } else if (claimed && claimed.length > 0) {
    await grantProPeriod(admin, auth.user.id);
  }

  return NextResponse.json({ success: true });
}
