import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { NDA2_GUIDE_PRODUCT, guideCookie, guideToken, registerGuideStudent, currentSiteUser, razorpayBuyerContact, razorpayClient } from '@/lib/nda2-guide';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = body || {};
  if (![orderId, paymentId, signature].every((v) => typeof v === 'string' && v)) {
    return NextResponse.json({ error: 'Missing payment details' }, { status: 400 });
  }
  const client = razorpayClient();
  if (!client) return NextResponse.json({ error: 'Payments are not configured on the server.' }, { status: 500 });

  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!).update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 });
  }

  // The signature proves payment; the order notes prove it was this guide, not another product.
  try {
    const order: any = await client.rzp.orders.fetch(orderId);
    if (order?.notes?.product !== NDA2_GUIDE_PRODUCT) {
      return NextResponse.json({ error: 'This payment is not for the guide.' }, { status: 400 });
    }
  } catch (e: any) {
    console.error('Guide verify: order fetch failed', e?.error || e?.message || e);
  }

  const contact = await razorpayBuyerContact(client.rzp, paymentId);
  const user = await currentSiteUser();
  await registerGuideStudent(paymentId, { userId: user?.id, ...contact });
  const token = guideToken(paymentId);
  const res = NextResponse.json({ success: true, token });
  res.cookies.set(guideCookie(token));
  return res;
}
