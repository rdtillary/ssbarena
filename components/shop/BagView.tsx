'use client';

import Link from 'next/link';
import { MAX_PER_ORDER, TEE_PRICE_INR, getTee, inr, teeImage } from '@/lib/shop';
import { useBag } from './cart';
import { Quantity } from './ProductView';
import { PriceDetails, Steps, primary, useBagGate } from './ui';

export function BagView() {
  const { lines, count, config, setQty } = useBag();
  const gate = useBagGate();
  if (gate) return gate;
  const tooMany = count > MAX_PER_ORDER;
  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">
      <Steps at={0} />
      <h1 className="mt-6 text-2xl font-black">Your bag</h1>
      <div className="mt-2 md:grid md:grid-cols-[1.4fr_1fr] md:gap-12">
        <ul className="divide-y divide-neutral-200">
          {lines.map((l) => {
            const t = getTee(l.slug)!;
            return (
              <li key={`${l.slug}${l.size}`} className="flex gap-4 py-5">
                <Link href={`/shop/${l.slug}`} className="shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={teeImage(l.slug, 'front', true)} alt="" width={600} height={600} className="h-28 w-28 rounded-md object-cover" />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-3">
                    <Link href={`/shop/${l.slug}`} className="font-bold hover:underline">{t.name} T-shirt</Link>
                    <p className="font-bold">{inr(l.qty * TEE_PRICE_INR)}</p>
                  </div>
                  <p className="text-sm text-neutral-600">Black, size {l.size}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <Quantity label={`${t.name}, size ${l.size}`} qty={l.qty} min={1} max={l.qty + MAX_PER_ORDER - count} onChange={(n) => setQty(l.slug, l.size, n)} />
                    <button type="button" onClick={() => setQty(l.slug, l.size, 0)} aria-label={`Remove ${t.name}, size ${l.size}`} className="h-11 text-sm font-semibold text-neutral-600 underline hover:text-neutral-950">Remove</button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 md:mt-5">
          <PriceDetails>
            {config!.canLook && !tooMany ? (
              <Link href="/shop/checkout" className={`mt-5 ${primary}`}>Checkout</Link>
            ) : (
              <p className="mt-5 rounded-md bg-neutral-100 p-4 text-center text-sm font-bold">{tooMany ? `You can order up to ${MAX_PER_ORDER} T-shirts at a time.` : 'Orders open soon'}</p>
            )}
          </PriceDetails>
          <Link href="/shop" className="mt-4 block text-center text-sm font-semibold underline">Continue shopping</Link>
        </div>
      </div>
    </main>
  );
}
