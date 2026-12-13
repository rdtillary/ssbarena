import { NextResponse } from 'next/server';
import { guideCookie, guideToken, registerGuideStudent, currentSiteUser, isPaidGuideOrder, razorpayClient } from '@/lib/nda2-guide';

export const runtime = 'nodejs';

// Unlock on a new device with the Razorpay payment id (it is in the Razorpay receipt email/SMS).
export async function POST(req: Request) {
  const { paymentId } = await req.json().catch(() => ({}));
  const id = String(paymentId || '').trim();
  if (!/^pay_[A-Za-z0-9]{6,40}$/.test(id)) {
    return NextResponse.json({ error: 'Enter the payment ID that starts with pay_' }, { status: 400 });
  }
  const client = razorpayClient();
  if (!client) return NextResponse.json({ error: 'Payments are not configured on the server.' }, { status: 500 });
  try {
    const payment: any = await client.rzp.payments.fetch(id);
    const ok =
      payment && ['captured', 'authorized'].includes(payment.status) && payment.order_id &&
      (await isPaidGuideOrder(client.rzp, payment.order_id));
    if (!ok) return NextResponse.json({ error: 'No paid guide purchase found for this payment ID.' }, { status: 404 });
    const user = await currentSiteUser();
    await registerGuideStudent(id, { userId: user?.id, email: payment.email, phone: payment.contact });
    const token = guideToken(id);
    const res = NextResponse.json({ success: true, token });
    res.cookies.set(guideCookie(token));
    return res;
  } catch {
    return NextResponse.json({ error: 'No paid guide purchase found for this payment ID.' }, { status: 404 });
  }
}
