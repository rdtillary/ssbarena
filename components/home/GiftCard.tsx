'use client';

import Link from 'next/link';
import { ChevronRight, Gift } from 'lucide-react';
import { useGift } from '@/components/shop/useGift';

/** Reminds a Lifetime buyer to pick their free T-shirt. */
export function GiftCard() {
  const info = useGift();
  if (!info?.gift || info.gift.claimed) return null;
  return (
    <Link href="/shop/gift" className="flex items-center gap-4 rounded-2xl border border-emerald-500/50 bg-emerald-500/10 p-4 hover:border-emerald-400">
      <Gift className="h-7 w-7 shrink-0 text-emerald-400" />
      <span className="flex-1"><b className="block text-white">Your free T-shirt is waiting</b><span className="text-sm text-slate-300">Pick a design and size, and tell us where to send it.</span></span>
      <ChevronRight className="h-5 w-5 text-emerald-400" />
    </Link>
  );
}
