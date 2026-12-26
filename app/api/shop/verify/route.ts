import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createLiveAdminSupabase } from '@/lib/supabase/admin';
import { markPaid, orderKey, sendToQikink } from '@/lib/shop-server';

export const runtime = 'nodejs';

/** Confirms a T-shirt payment and sends the order to print. The webhook does the same if this never runs. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = b || {};
  if (![orderId, paymentId, signature].every((v) => typeof v === 'string' && v)) {
    return NextResponse.json({ error: 'Missing payment details' }, { status: 400 });
  }
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return NextResponse.json({ error: 'Payments are not configured on the server.' }, { status: 500 });
  const want = Buffer.from(crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex'));
  const got = Buffer.from(signature);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) {
    return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 });
  }
  const admin = createLiveAdminSupabase();
  try {
    const order = await markPaid(admin, orderId, paymentId);
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    // Not awaited: the buyer should not wait for the printer. The 10-minute job retries if this fails.
    void sendToQikink(admin, order.order_no).catch((e) => console.error('Shop send failed', e?.message));
    return NextResponse.json({ orderNo: order.order_no, key: orderKey(order.order_no) });
  } catch (e: any) {
    console.error('Shop verify failed', e?.message);
    return NextResponse.json({ error: 'Payment received. Your order will be confirmed in a few minutes.' }, { status: 500 });
  }
}
