import { NextResponse } from 'next/server';
import { NDA2_GUIDE_PRICE_INR, NDA2_GUIDE_PRODUCT, razorpayClient } from '@/lib/nda2-guide';

export const runtime = 'nodejs';

// ₹19 guide order. No sign-in needed; the price is fixed on the server.
export async function POST() {
  const client = razorpayClient();
  if (!client) return NextResponse.json({ error: 'Payments are not configured on the server.' }, { status: 500 });
  try {
    const amount = NDA2_GUIDE_PRICE_INR * 100;
    const order: any = await client.rzp.orders.create({
      amount,
      currency: 'INR',
      receipt: `guide_${Date.now()}`,
      notes: { product: NDA2_GUIDE_PRODUCT },
    });
    return NextResponse.json({ orderId: order.id, amount, currency: 'INR', keyId: client.keyId });
  } catch (e: any) {
    console.error('Guide order failed', e?.error || e?.message || e);
    return NextResponse.json({ error: 'Could not start the payment. Please try again.' }, { status: 500 });
  }
}
