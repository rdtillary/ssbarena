import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/admin-auth';
import { isReady, loadSettings } from '@/lib/shop-server';
import { DEFAULT_DELIVERY_INR } from '@/lib/shop';

export const dynamic = 'force-dynamic';

/** Can this visitor buy right now, and what does delivery cost? The admin can buy before the shop opens, to order a sample. */
export async function GET() {
  const s = await loadSettings();
  const ready = isReady(s);
  const open = ready && s.open;
  const admin = !open && Boolean(await verifyAdmin());
  const canBuy = open || (ready && admin);
  // The admin can walk through the whole checkout before the shop is connected; only paying is off.
  return NextResponse.json({ canBuy, preview: admin, canLook: canBuy || admin, deliveryInr: s?.delivery_inr ?? DEFAULT_DELIVERY_INR });
}
