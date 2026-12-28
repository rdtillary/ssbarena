import { NextResponse } from 'next/server';
import { createLiveAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase } from '@/lib/supabase/server';
import { verifyAdmin } from '@/lib/admin-auth';
import { getRazorpay } from '@/lib/razorpay-sub';
import { SHOP_LIVE, MAX_PER_ORDER, checkAddress, cleanLines, countLines, deliveryInr, isDeliveryRate, subtotalInr } from '@/lib/shop';
import { SHOP_PRODUCT, canSell, itemsText, loadSettings, newOrderNo } from '@/lib/shop-server';

export const runtime = 'nodejs';

const UTM = ['utm_source', 'utm_medium', 'utm_campaign'];

/** Starts a T-shirt order. The price is worked out here. The browser only says which delivery rate this buyer was shown, and it must be a real one. */
export async function POST(req: Request) {
  if (!SHOP_LIVE) return NextResponse.json({ error: 'The store is closed right now.' }, { status: 503 });
  const body = await req.json().catch(() => ({}));
  const lines = cleanLines(body?.lines);
  if (!lines.length) return NextResponse.json({ error: 'Your bag is empty.' }, { status: 400 });
  if (countLines(lines) > MAX_PER_ORDER) {
    return NextResponse.json({ error: `You can order up to ${MAX_PER_ORDER} T-shirts at a time.` }, { status: 400 });
  }
  const checked = checkAddress(body?.address);
  if ('error' in checked) return NextResponse.json(checked, { status: 400 });

  const admin = createLiveAdminSupabase();
  const settings = await loadSettings(admin);
  if (!canSell(settings) || (!settings.open && !(await verifyAdmin()))) {
    return NextResponse.json({ error: 'Orders are not open yet. Please check back soon.' }, { status: 503 });
  }

  const subtotal = subtotalInr(lines);
  const rate = body?.deliveryRate;
  const delivery = isDeliveryRate(rate) ? deliveryInr(lines, rate) : NaN;
  const total = subtotal + delivery;
  // The total the buyer saw must be the total they pay.
  if (!isDeliveryRate(rate) || Number(body?.total) !== total) {
    return NextResponse.json({ error: 'The total has changed. Please refresh the page and check it again.' }, { status: 409 });
  }

  try {
    const { data: auth } = await createServerSupabase().auth.getUser();
    const orderNo = newOrderNo();
    const utm = Object.fromEntries(UTM.filter((k) => typeof body?.utm?.[k] === 'string' && body.utm[k]).map((k) => [k, body.utm[k].slice(0, 60)]));
    const rzp: any = await getRazorpay().orders.create({
      amount: total * 100,
      currency: 'INR',
      receipt: orderNo,
      notes: { product: SHOP_PRODUCT, shop_order: orderNo, name: checked.ok.name, items: itemsText(lines).slice(0, 250), ...utm },
    });
    const { error } = await admin.from('shop_orders').insert({
      order_no: orderNo,
      user_id: auth?.user?.id || null,
      items: lines,
      subtotal_inr: subtotal,
      delivery_inr: delivery,
      total_inr: total,
      ...checked.ok,
      razorpay_order_id: rzp.id,
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({ orderNo, orderId: rzp.id, amount: total * 100, currency: 'INR', keyId: process.env.RAZORPAY_KEY_ID });
  } catch (e: any) {
    console.error('Shop order failed', e?.error?.description || e?.message || e);
    return NextResponse.json({ error: 'Could not start the payment. Please try again.' }, { status: 500 });
  }
}
