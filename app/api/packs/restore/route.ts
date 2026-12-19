import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { currentUser } from '@/lib/exam-server';
import { claimPackOrder } from '@/lib/pack-server';

export const runtime = 'nodejs';

// Signed-in buyer who paid as a guest on another phone: enter the Razorpay payment id (pay_...).
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Please sign in first' }, { status: 401 });
  const { paymentId } = await req.json().catch(() => ({}));
  const id = String(paymentId || '').trim();
  if (!/^pay_[A-Za-z0-9]{6,40}$/.test(id)) {
    return NextResponse.json({ error: 'Enter the payment ID that starts with pay_' }, { status: 400 });
  }
  try {
    const rz = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID!, key_secret: process.env.RAZORPAY_KEY_SECRET! });
    const payment: any = await rz.payments.fetch(id);
    if (!payment?.order_id || !['captured', 'authorized'].includes(payment.status)) throw new Error('not paid');
    const admin = createAdminSupabase();
    await admin
      .from('payment_orders')
      .update({ status: 'paid', razorpay_payment_id: id })
      .eq('razorpay_order_id', payment.order_id)
      .like('plan', 'pack:%')
      .or('status.is.null,status.neq.paid');
    if (!(await claimPackOrder(admin, user.id, payment.order_id))) throw new Error('not claimable');
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'No unclaimed pack purchase found for this payment ID.' }, { status: 404 });
  }
}
