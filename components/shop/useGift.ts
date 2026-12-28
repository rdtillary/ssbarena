'use client';

import { useEffect, useState } from 'react';
import { SHOP_LIVE } from '@/lib/shop';

export type GiftInfo = { left: number; signedIn: boolean; gift: { claimed: boolean; orderNo?: string; key?: string } | null };

let shared: Promise<GiftInfo | null> | null = null;

/** The free T-shirt offer. One request per page load, however many places show it. */
export function useGift() {
  const [info, setInfo] = useState<GiftInfo | null>(null);
  useEffect(() => {
    if (!SHOP_LIVE) return;
    shared ||= fetch('/api/shop/gift', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    shared.then(setInfo);
  }, []);
  return info;
}

export const giftOffer = (left: number) => `Free T-shirt for the next ${left === 1 ? 'buyer' : `${left} buyers`}`;
