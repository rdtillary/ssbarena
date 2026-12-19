import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { getPack } from '@/lib/packs';

export const runtime = 'nodejs';

// A pack order with no sign-in. The price is always taken from the server.
export async function POST(req: Request) {
  const { packId } = await req.json().catch(() => ({}));
  const pack = getPack(String(packId || ''));
  if (!pack) return NextResponse.json({ error: 'This pack is not on sale.' }, { status: 400 });

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return NextResponse.json({ error: 'Payments are not configured on the server.' }, { status: 500 });
  }
  try {
    const amount = pack.priceInr * 100;
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order: any = await razorpay.orders.create({
      amount,
      currency: 'INR',
      receipt: `pack_${Date.now()}`,
      notes: { product: 'pack', pack: pack.id },
    });
    const { error } = await createAdminSupabase().from('payment_orders').insert({
      user_id: null,
      razorpay_order_id: order.id,
      amount_paise: amount,
      status: 'created',
      plan: `pack:${pack.id}`,
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({ orderId: order.id, amount, currency: 'INR', keyId });
  } catch (e: any) {
    console.error('Guest pack order failed', e?.error || e?.message || e);
    return NextResponse.json({ error: 'Could not create the payment order. Please try again.' }, { status: 500 });
  }
}
