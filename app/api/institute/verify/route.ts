import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { getRazorpay } from '@/lib/razorpay-sub';
import { applyBatchPayment, instituteByToken } from '@/lib/institute-server';

export const runtime = 'nodejs';

// Called right after checkout so the portal goes live at once. The webhook is the backup.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { token, razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = body;
  const admin = createAdminSupabase();
  const institute = await instituteByToken(admin, token);
  if (!institute) return NextResponse.json({ error: 'Invalid link' }, { status: 403 });

  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    .update(`${razorpay_payment_id}|${razorpay_subscription_id}`)
    .digest('hex');
  if (expected !== razorpay_signature) return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 });

  const { data: batch } = await admin
    .from('batches')
    .select('*')
    .eq('institute_id', institute.id)
    .eq('razorpay_subscription_id', razorpay_subscription_id)
    .maybeSingle();
  if (!batch) return NextResponse.json({ error: 'Subscription does not match' }, { status: 403 });

  try {
    const payment = await getRazorpay().payments.fetch(razorpay_payment_id);
    const due = Math.round(Number(batch.price_per_student) * 100) * batch.student_limit;
    if (!['captured', 'authorized'].includes(payment.status) || payment.amount < due) {
      return NextResponse.json({ pending: true });
    }
    await applyBatchPayment(admin, batch.id, razorpay_payment_id, payment.amount);
    await admin.from('batches').update({ autopay_status: 'active' }).eq('id', batch.id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('institute verify failed', err?.error || err?.message);
    return NextResponse.json({ pending: true });
  }
}
