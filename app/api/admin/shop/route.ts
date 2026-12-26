import { NextResponse } from 'next/server';
import { createLiveAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';
import { SIZES } from '@/lib/shop';
import { canSell, isReady, keysSet, loadSettings, sendToQikink, skusSet, testQikink } from '@/lib/shop-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const denied = () => NextResponse.json({ error: 'Unauthorized' }, { status: 403 });

export async function GET() {
  if (!(await verifyAdmin())) return denied();
  const admin = createLiveAdminSupabase();
  const settings = await loadSettings(admin);
  if (!settings) return NextResponse.json({ keys: keysSet(), settings: null, orders: [] });
  const { data, error } = await admin.from('shop_orders').select('*').neq('status', 'created').order('created_at', { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const { data: reviews } = await admin.from('shop_reviews').select('id, order_no, tee, name, stars, body, hidden').order('created_at', { ascending: false }).limit(200);
  return NextResponse.json({ reviews, keys: keysSet(), settings, ready: isReady(settings), canSell: canSell(settings), orders: data });
}

export async function POST(req: Request) {
  if (!(await verifyAdmin())) return denied();
  const b = await req.json().catch(() => ({}));
  const admin = createLiveAdminSupabase();
  const settings = await loadSettings(admin);
  if (!settings) return NextResponse.json({ error: 'Run the shop SQL in Supabase first.' }, { status: 400 });
  const now = new Date().toISOString();
  const saveSettings = async (patch: Record<string, unknown>) => {
    const { error } = await admin.from('shop_settings').update({ ...patch, updated_at: now }).eq('id', 1);
    if (error) throw new Error(error.message);
  };

  try {
    if (b.action === 'save') {
      const skus = Object.fromEntries(SIZES.map((z) => [z, String(b.skus?.[z] || '').trim().slice(0, 50)]));
      const delivery = Math.round(Number(b.delivery_inr));
      if (!(delivery >= 0 && delivery <= 500)) return NextResponse.json({ error: 'Delivery must be between ₹0 and ₹500.' }, { status: 400 });
      const next = { ...settings, skus, delivery_inr: delivery, mode: b.mode === 'live' ? ('live' as const) : ('sandbox' as const) };
      // Orders wait here until Qikink is live, but without SKUs they could never be printed.
      await saveSettings({ skus, delivery_inr: delivery, mode: next.mode, open: settings.open && canSell(next) });
      return NextResponse.json({ message: settings.open && !canSell(next) ? 'Saved. The shop is closed until all five SKUs are filled in.' : 'Saved.' });
    }
    if (b.action === 'test') {
      if (!keysSet().qikink) return NextResponse.json({ error: 'Add the two Qikink keys in Render first.' }, { status: 400 });
      if (!skusSet(settings)) return NextResponse.json({ error: 'Save the five SKUs first.' }, { status: 400 });
      return NextResponse.json({ message: await testQikink(settings) });
    }
    if (b.action === 'open') {
      if (b.open && !canSell(settings)) return NextResponse.json({ error: 'Finish the steps above first.' }, { status: 400 });
      if (b.open && isReady(settings)) await testQikink(settings); // the keys must work right now
      await saveSettings({ open: Boolean(b.open) });
      return NextResponse.json({ message: b.open ? (isReady(settings) ? 'The shop is open.' : 'The shop is open. Orders wait here until Qikink is live.') : 'The shop is closed.' });
    }
    if (b.action === 'review') {
      const { data } = await admin.from('shop_reviews').update({ hidden: Boolean(b.hidden) }).eq('id', String(b.id)).select('id');
      return data?.length ? NextResponse.json({ message: b.hidden ? 'The review is hidden.' : 'The review shows again.' }) : NextResponse.json({ error: 'Review not found.' }, { status: 404 });
    }
    const orderNo = String(b.orderNo || '');
    if (b.action === 'resend') {
      // One counted try, so the send first looks whether Qikink already has the order.
      const { data } = await admin.from('shop_orders').update({ qikink_attempts: 1, updated_at: now }).eq('order_no', orderNo).in('qikink_state', ['waiting', 'error']).select('order_no');
      if (!data?.length) return NextResponse.json({ error: 'This order is not waiting to be sent.' }, { status: 400 });
      await sendToQikink(admin, orderNo);
      const { data: o } = await admin.from('shop_orders').select('qikink_state, qikink_error').eq('order_no', orderNo).maybeSingle();
      return o?.qikink_state === 'sent' ? NextResponse.json({ message: 'Sent to Qikink.' }) : NextResponse.json({ error: o?.qikink_error || 'Not sent. Finish connecting Qikink first.' }, { status: 502 });
    }
    if (b.action === 'status' && ['cancelled', 'refunded', 'delivered'].includes(b.status)) {
      const { data } = await admin.from('shop_orders').update({ status: b.status, updated_at: now }).eq('order_no', orderNo).neq('status', 'created').select('order_no');
      return data?.length ? NextResponse.json({ message: 'Saved.' }) : NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Something went wrong' }, { status: 502 });
  }
}
