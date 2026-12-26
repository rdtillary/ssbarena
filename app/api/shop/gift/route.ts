import { NextResponse } from 'next/server';
import { createLiveAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase } from '@/lib/supabase/server';
import { SIZES, checkAddress, getTee } from '@/lib/shop';
import { alertGift, orderKey, sendToQikink } from '@/lib/shop-server';
import { giftOf, giftsLeft, reserveMissedGift } from '@/lib/shop-gift';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** How many free shirts are left, and whether this buyer has one waiting. ?claim=1 is the claim page. */
export async function GET(req: Request) {
  const admin = createLiveAdminSupabase();
  const { data: auth } = await createServerSupabase().auth.getUser();
  const userId = auth?.user?.id;
  let gift = userId ? await giftOf(admin, userId) : null;
  if (userId && !gift && new URL(req.url).searchParams.get('claim') && (await reserveMissedGift(admin, userId).catch(() => false))) gift = await giftOf(admin, userId);
  return NextResponse.json({
    left: await giftsLeft(admin),
    signedIn: Boolean(userId),
    gift: gift && (gift.status === 'created' ? { claimed: false } : { claimed: true, orderNo: gift.order_no, key: orderKey(gift.order_no) }),
  });
}

/** The buyer picks a design, a size and an address. Works once. */
export async function POST(req: Request) {
  const { data: auth } = await createServerSupabase().auth.getUser();
  if (!auth?.user) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  if (!getTee(String(b?.slug)) || !SIZES.includes(b?.size)) return NextResponse.json({ error: 'Choose a design and a size.' }, { status: 400 });
  const checked = checkAddress(b?.address);
  if ('error' in checked) return NextResponse.json(checked, { status: 400 });

  const admin = createLiveAdminSupabase();
  const now = new Date().toISOString();
  const { data, error } = await admin
    .from('shop_orders')
    .update({ ...checked.ok, items: [{ slug: b.slug, size: b.size, qty: 1 }], status: 'paid', paid_at: now, qikink_state: 'waiting', updated_at: now })
    .eq('user_id', auth.user.id)
    .eq('total_inr', 0)
    .eq('status', 'created')
    .select('*');
  if (error) return NextResponse.json({ error: 'Could not save it. Please try again.' }, { status: 500 });
  const order = data?.[0];
  if (!order) return NextResponse.json({ error: 'There is no free T-shirt waiting on this account.' }, { status: 409 });
  await alertGift(admin, order);
  void sendToQikink(admin, order.order_no).catch((e) => console.error('Gift send failed', e?.message));
  return NextResponse.json({ orderNo: order.order_no, key: orderKey(order.order_no) });
}
