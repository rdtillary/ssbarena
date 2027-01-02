import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { capsuleHasTest, getSeries, seriesOpen, testsSource } from '@/lib/exams';
import { currentUser, ownsSeries } from '@/lib/exam-server';

// The price is always taken from the server, never from the browser.
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Please sign in first' }, { status: 401 });

  const { seriesId } = await req.json().catch(() => ({}));
  const series = getSeries(String(seriesId || ''));
  if (!series || !seriesOpen(series)) {
    return NextResponse.json({ error: 'This capsule is not on sale.' }, { status: 400 });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return NextResponse.json({ error: 'Payments are not configured on the server.' }, { status: 500 });
  }

  try {
    const admin = createAdminSupabase();
    if (await ownsSeries(admin, user.id, series.id)) {
      return NextResponse.json({ error: 'You already own this capsule.' }, { status: 409 });
    }
    const { data: paid, error: paidErr } = await admin
      .from('mock_tests')
      .select('series_id, title, paper')
      .eq('series_id', testsSource(series.id))
      .eq('is_published', true)
      .eq('is_free', false);
    if (paidErr) throw new Error(paidErr.message);
    if (!paid?.some((t: any) => capsuleHasTest(series.id, t))) return NextResponse.json({ error: 'Full tests are coming soon.' }, { status: 400 });

    const amount = series.priceInr * 100;
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order: any = await razorpay.orders.create({ amount, currency: 'INR', receipt: `exam_${Date.now()}` });

    const { error } = await admin.from('payment_orders').insert({
      user_id: user.id,
      razorpay_order_id: order.id,
      amount_paise: amount,
      status: 'created',
      plan: `exam:${series.id}`,
    });
    if (error) throw new Error(error.message);

    return NextResponse.json({ orderId: order.id, amount, currency: 'INR', keyId });
  } catch (e: any) {
    console.error('Exam order failed', e?.error || e?.message || e);
    return NextResponse.json({ error: 'Could not create the payment order. Please try again.' }, { status: 500 });
  }
}
