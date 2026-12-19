import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { currentUser, isAdminUser } from '@/lib/exam-server';
import { ownsPack } from '@/lib/pack-server';
import { getPack } from '@/lib/packs';

// The price is always taken from the server, never from the browser.
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Please sign in first' }, { status: 401 });

  const { packId } = await req.json().catch(() => ({}));
  const pack = getPack(String(packId || ''));
  if (!pack) return NextResponse.json({ error: 'This pack is not on sale.' }, { status: 400 });

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return NextResponse.json({ error: 'Payments are not configured on the server.' }, { status: 500 });
  }

  try {
    const admin = createAdminSupabase();
    if (isAdminUser(user.email) || (await ownsPack(admin, user.id, pack.id))) {
      return NextResponse.json({ error: 'You already own this pack.' }, { status: 409 });
    }
    const amount = pack.priceInr * 100;
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order: any = await razorpay.orders.create({ amount, currency: 'INR', receipt: `pack_${Date.now()}` });

    const { error } = await admin.from('payment_orders').insert({
      user_id: user.id,
      razorpay_order_id: order.id,
      amount_paise: amount,
      status: 'created',
      plan: `pack:${pack.id}`,
    });
    if (error) throw new Error(error.message);

    return NextResponse.json({ orderId: order.id, amount, currency: 'INR', keyId });
  } catch (e: any) {
    console.error('Pack order failed', e?.error || e?.message || e);
    return NextResponse.json({ error: 'Could not create the payment order. Please try again.' }, { status: 500 });
  }
}
