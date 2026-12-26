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
  const canBuy = open || (ready && (await verifyAdmin()));
  return NextResponse.json({ canBuy, preview: canBuy && !open, deliveryInr: s?.delivery_inr ?? DEFAULT_DELIVERY_INR });
}
