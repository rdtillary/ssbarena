import { NextResponse } from 'next/server';
import { createLiveAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase } from '@/lib/supabase/server';
import { orderKey, orderKeyOk, type ShopOrder } from '@/lib/shop-server';
import { stageOf } from '@/lib/shop';

export const dynamic = 'force-dynamic';

const brief = (o: ShopOrder) => ({ orderNo: o.order_no, key: orderKey(o.order_no), items: o.items, total: o.total_inr, stage: stageOf(o), at: o.paid_at || o.created_at });

/** ?no=&k= one order (its private link). Without them: the signed-in buyer's own orders. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const no = String(q.get('no') || '').toLowerCase();
  const admin = createLiveAdminSupabase();
  if (no) {
    if (!orderKeyOk(no, q.get('k'))) return NextResponse.json({ error: 'This order link is not valid.' }, { status: 403 });
    const { data } = await admin.from('shop_orders').select('*').eq('order_no', no).maybeSingle();
    if (!data) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    const o = data as ShopOrder;
    // Undefined when the reviews table is missing: the page then leaves the review box out.
    const rev = stageOf(o) === 'delivered' ? await admin.from('shop_reviews').select('stars, body, tee').eq('order_no', no).maybeSingle() : null;
    return NextResponse.json({
      order: {
        ...brief(o), subtotal: o.subtotal_inr, delivery: o.delivery_inr, paymentId: o.razorpay_payment_id,
        name: o.name, address: o.address, city: o.city, state: o.state, pincode: o.pincode,
        courier: o.courier, awb: o.awb, trackingLink: o.tracking_link, helpAsked: Boolean(o.help_message),
        review: rev && !rev.error ? rev.data : undefined,
      },
    });
  }
  const { data: auth } = await createServerSupabase().auth.getUser();
  if (!auth?.user) return NextResponse.json({ orders: [], signedIn: false });
  const { data } = await admin.from('shop_orders').select('*').eq('user_id', auth.user.id).neq('status', 'created').order('created_at', { ascending: false }).limit(50);
  return NextResponse.json({ orders: (data || []).map(brief), signedIn: true });
}

/** Find an order by its number and the phone it was placed with. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const no = String(b?.orderNo || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const phone = String(b?.phone || '').replace(/\D/g, '').slice(-10);
  if (!no || phone.length !== 10) return NextResponse.json({ error: 'Enter the order number and the 10-digit phone number.' }, { status: 400 });
  const { data } = await createLiveAdminSupabase().from('shop_orders').select('order_no').eq('order_no', no).eq('phone', phone).neq('status', 'created').maybeSingle();
  if (!data) return NextResponse.json({ error: 'No order matches that number and phone.' }, { status: 404 });
  return NextResponse.json({ orderNo: data.order_no, key: orderKey(data.order_no) });
}
