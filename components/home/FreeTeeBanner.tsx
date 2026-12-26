'use client';

import { useGift } from '@/components/shop/useGift';
import { teeImage } from '@/lib/shop';

/** Free T-shirt with the Lifetime Pass. Goes away by itself when all of them are taken. */
export function FreeTeeBanner({ onGetLifetime }: { onGetLifetime: () => void }) {
  const info = useGift();
  if (!info || info.left < 1 || info.gift) return null;
  return (
    <button type="button" onClick={onGetLifetime} className="group flex w-full items-center gap-3 overflow-hidden rounded-2xl bg-amber-400 pr-3 text-left text-neutral-950 transition hover:brightness-105 sm:gap-6 sm:pr-6">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={teeImage('tiger-hill-5062', 'model', true)} alt="" width={600} height={600} className="h-[88px] w-[88px] shrink-0 object-cover sm:h-28 sm:w-28" />
      <span className="min-w-0 flex-1 text-base font-black leading-snug tracking-tight sm:text-2xl">Free T-shirt for next {info.left === 1 ? 'Lifetime user' : `${info.left} Lifetime users`}</span>
      <span className="inline-flex h-10 shrink-0 items-center rounded-full bg-neutral-950 px-4 text-sm font-bold text-white sm:px-6">Buy now</span>
    </button>
  );
}
