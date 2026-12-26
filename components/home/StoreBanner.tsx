import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { DELIVERY_TEXT, TEE_PRICE_INR, inr, teeImage } from '@/lib/shop';

/** The way into the T-shirt shop, at the very top of home. */
export function StoreBanner() {
  return (
    <Link href="/shop" className="group relative flex items-stretch overflow-hidden rounded-2xl bg-[#d9d8d5] text-neutral-950 transition hover:brightness-105">
      <div className="flex min-w-0 flex-1 flex-col justify-center py-5 pl-5 sm:py-7 sm:pl-8">
        <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
          <span aria-hidden className="h-2 w-2 rounded-full bg-emerald-600 motion-safe:animate-pulse" /> Live now
        </p>
        <p className="mt-1 text-4xl font-black leading-none tracking-tight sm:text-6xl">S.A.S</p>
        <p className="mt-1.5 text-sm font-bold sm:text-lg">SSB Arena Store</p>
        <p className="mt-1 text-xs text-neutral-700 sm:text-sm">Defence T-shirts, {inr(TEE_PRICE_INR)}. {DELIVERY_TEXT}.</p>
        <span className="mt-3 inline-flex h-10 w-fit items-center gap-1 rounded-full bg-neutral-950 pl-4 pr-3 text-sm font-bold text-white">
          Shop now <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={teeImage('touch-the-sky', 'front', true)} srcSet={`${teeImage('touch-the-sky', 'front', true)} 600w, ${teeImage('touch-the-sky', 'front')} 1200w`} sizes="(min-width: 640px) 380px, 46vw" alt="Black T-shirt with a fighter aircraft print" width={600} height={600} className="w-[46%] max-w-[380px] shrink-0 object-cover" />
    </Link>
  );
}
