import { NextResponse } from 'next/server';
import { createLiveAdminSupabase } from '@/lib/supabase/admin';
import { alertHelp, orderKeyOk } from '@/lib/shop-server';

/** A buyer's message about their order. Shows on /admin/shop and in the Telegram channel. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const no = String(b?.orderNo || '');
  const message = String(b?.message || '').trim().slice(0, 1000);
  if (!orderKeyOk(no, String(b?.key || ''))) return NextResponse.json({ error: 'This order link is not valid.' }, { status: 403 });
  if (message.length < 5) return NextResponse.json({ error: 'Tell us what went wrong.' }, { status: 400 });
  const admin = createLiveAdminSupabase();
  const { data, error } = await admin.from('shop_orders').update({ help_message: message, help_at: new Date().toISOString() }).eq('order_no', no).select('*').maybeSingle();
  if (error || !data) return NextResponse.json({ error: 'Could not send it. Please try again.' }, { status: 500 });
  await alertHelp(admin, data, message);
  return NextResponse.json({ ok: true });
}
