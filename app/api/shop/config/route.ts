import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/admin-auth';
import { SHOP_LIVE } from '@/lib/shop';
import { canSell, isReady, loadSettings } from '@/lib/shop-server';

export const dynamic = 'force-dynamic';

/** Can this visitor buy right now? The admin can buy before the shop opens, to order a sample. */
export async function GET() {
  if (!SHOP_LIVE) return NextResponse.json({ canBuy: false, preview: false, canLook: false, printing: false });
  const s = await loadSettings();
  const sells = canSell(s);
  const open = sells && s.open;
  const admin = !open && Boolean(await verifyAdmin());
  const canBuy = open || (sells && admin);
  // The admin can walk through the whole checkout before the shop is connected; only paying is off.
  return NextResponse.json({ canBuy, preview: admin, canLook: canBuy || admin, printing: isReady(s) });
}
