'use client';

import { ChevronRight } from 'lucide-react';
import { useGift } from '@/components/shop/useGift';
import { LIFETIME_PRICE_INR } from '@/lib/pricing';
import { teeImage } from '@/lib/shop';

/** Free T-shirt with the Lifetime Pass. Goes away by itself when all of them are taken. */
export function FreeTeeBanner({ onGetLifetime }: { onGetLifetime: () => void }) {
  const info = useGift();
  if (!info || info.left < 1 || info.gift) return null;
  return (
    <button type="button" onClick={onGetLifetime} className="group flex w-full items-stretch overflow-hidden rounded-2xl bg-amber-400 text-left text-neutral-950 transition hover:brightness-105">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={teeImage('tiger-hill-5062', 'model', true)} alt="Man in the black Tiger Hill T-shirt" width={600} height={600} className="w-[34%] max-w-[220px] shrink-0 object-cover" />
      <span className="flex min-w-0 flex-1 flex-col justify-center p-4 sm:px-8 sm:py-6">
        <span className="text-2xl font-black leading-tight tracking-tight sm:text-4xl">Free T-shirt</span>
        <span className="mt-1 text-sm font-bold sm:text-lg">For the next {info.left === 1 ? 'person' : `${info.left} people`} who buy the Lifetime Pass</span>
        <span className="mt-1 text-xs sm:text-sm">You pick the design. Delivery is free.</span>
        <span className="mt-3 inline-flex h-10 w-fit items-center gap-1 rounded-full bg-neutral-950 pl-4 pr-3 text-sm font-bold text-white">
          Get Lifetime, ₹{LIFETIME_PRICE_INR} <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </span>
    </button>
  );
}
