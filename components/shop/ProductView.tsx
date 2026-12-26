'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, Minus, Plus, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import { DELIVERY_TEXT, MAX_PER_ORDER, SIZES, SIZE_CHART, TEES, TEE_PRICE_INR, TEE_VIEWS, VIEW_ALT, inr, teeImage, type Size, type TeeProduct } from '@/lib/shop';
import { useBag } from './cart';
import { Reviews } from './Reviews';
import { TeeCard, primary, secondary, useDeliveryDates } from './ui';

export function ProductView({ tee }: { tee: TeeProduct }) {
  const { add, count, config } = useBag();
  const router = useRouter();
  const dates = useDeliveryDates();
  const [size, setSize] = useState<Size | null>(null);
  const [qty, setQty] = useState(1);
  const [needSize, setNeedSize] = useState(false);
  const [added, setAdded] = useState(false);
  const [view, setView] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const sizes = useRef<HTMLFieldSetElement>(null);

  const closed = Boolean(config && !config.canLook);
  const full = count + qty > MAX_PER_ORDER;

  const show = (i: number) => {
    const el = strip.current;
    el?.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };

  const put = (then?: () => void) => {
    if (!size) {
      setNeedSize(true);
      sizes.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    add(tee.slug, size, qty);
    if (then) then();
    else setAdded(true);
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pt-3 md:pt-6">
      <nav aria-label="You are here" className="mb-3 text-xs text-neutral-600">
        <Link href="/shop" className="hover:underline">T-shirts</Link> / <span className="text-neutral-950">{tee.name}</span>
      </nav>
      <div className="md:grid md:grid-cols-[1.1fr_1fr] md:gap-12">
        <div className="min-w-0 md:sticky md:top-24 md:self-start">
          <div
            ref={strip}
            onScroll={(e) => setView(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
            className="flex snap-x snap-mandatory overflow-x-auto rounded-md bg-neutral-100 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {TEE_VIEWS.map((v, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={v} src={teeImage(tee.slug, v)} alt={`${tee.name}, ${VIEW_ALT[v]}`} width={1200} height={1200} loading={i ? 'lazy' : 'eager'} className="aspect-square w-full shrink-0 snap-center object-cover" />
            ))}
          </div>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {TEE_VIEWS.map((v, i) => (
              <button key={v} type="button" onClick={() => show(i)} aria-label={`Show ${VIEW_ALT[v]}`} aria-current={view === i} className={`overflow-hidden rounded border-2 ${view === i ? 'border-neutral-950' : 'border-transparent hover:border-neutral-300'}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={teeImage(tee.slug, v, true)} alt="" width={600} height={600} className="aspect-square w-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 md:mt-0">
          <h1 className="text-2xl font-black sm:text-3xl">{tee.name} T-shirt</h1>
          <p className="mt-1 text-neutral-600">{tee.line}</p>
          <p className="mt-4 text-3xl font-black">{inr(TEE_PRICE_INR)}</p>
          <p className="text-xs text-neutral-600">Taxes included. Delivery charge is added at checkout.</p>

          <fieldset ref={sizes} className="mt-6">
            <legend className="text-sm font-bold">Size{size ? `: ${size}` : ''}</legend>
            <div className="mt-2 grid grid-cols-5 gap-2">
              {SIZES.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={size === s}
                  onClick={() => { setSize(s); setNeedSize(false); setAdded(false); }}
                  className={`h-12 rounded-md border text-sm font-bold ${size === s ? 'border-neutral-950 bg-neutral-950 text-white' : needSize ? 'border-red-600' : 'border-neutral-300 hover:border-neutral-950'}`}
                >
                  {s}
                </button>
              ))}
            </div>
            <p role="status" className={`mt-2 text-xs ${needSize ? 'font-bold text-red-700' : 'text-neutral-600'}`}>
              {needSize ? 'Choose a size first.' : size ? `Chest ${SIZE_CHART[size].chest} in, length ${SIZE_CHART[size].length} in (the shirt, not your body).` : 'Not sure? Match a T-shirt you already like to the size chart below.'}
            </p>
          </fieldset>

          <div className="mt-5 flex items-center gap-4">
            <span className="text-sm font-bold">Quantity</span>
            <Quantity label={tee.name} qty={qty} min={1} max={MAX_PER_ORDER} onChange={(n) => { setQty(n); setAdded(false); }} />
          </div>

          <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-neutral-200 bg-white px-4 py-3 md:static md:mx-0 md:border-0 md:p-0">
            {closed ? (
              <p className="flex h-14 items-center justify-center rounded-md bg-neutral-100 text-base font-bold">Orders open soon</p>
            ) : added ? (
              <div className="grid grid-cols-2 gap-2">
                <p role="status" className="flex h-14 items-center justify-center gap-1.5 text-sm font-bold text-emerald-800"><Check className="h-5 w-5" /> Added to bag</p>
                <Link href="/shop/bag" className={primary}>Go to bag</Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={!config || full} onClick={() => put()} className={secondary}>Add to bag</button>
                <button type="button" disabled={!config || full} onClick={() => put(() => router.push('/shop/checkout'))} className={primary}>Buy now</button>
              </div>
            )}
            {full && !added && <p className="mt-2 text-center text-xs font-bold text-red-700">You can order up to {MAX_PER_ORDER} T-shirts at a time.</p>}
          </div>

          <ul className="mt-6 divide-y divide-neutral-200 rounded-lg border border-neutral-200 text-sm">
            <li className="flex gap-3 p-4"><Truck className="h-5 w-5 shrink-0" /><span><b>{DELIVERY_TEXT}</b><span className="block text-neutral-600">{dates || 'Printed for you after you order'}</span></span></li>
            <li className="flex gap-3 p-4"><ShieldCheck className="h-5 w-5 shrink-0" /><span><b>Secure online payment</b><span className="block text-neutral-600">UPI, cards and net banking. No cash on delivery.</span></span></li>
            <li className="flex gap-3 p-4"><RefreshCw className="h-5 w-5 shrink-0" /><span><b>Faulty shirts replaced</b><span className="block text-neutral-600">Tell us within 5 days. We do not take back a wrong size. <Link href="/refund-policy#tshirts" className="underline">Returns policy</Link></span></span></li>
          </ul>

          <div className="mt-6 border-t border-neutral-200">
            <Fold title="About this design" open><p>{tee.story}</p></Fold>
            <Fold title="Size chart" open>
              <table className="w-full text-left">
                <thead><tr>{['Size', 'Chest (in)', 'Length (in)'].map((h) => <th key={h} scope="col" className="border-b border-neutral-300 pb-2 font-semibold text-neutral-600">{h}</th>)}</tr></thead>
                <tbody>
                  {SIZES.map((s) => (
                    <tr key={s} className={size === s ? 'bg-neutral-100 font-bold text-neutral-950' : ''}>
                      <th scope="row" className="border-b border-neutral-200 py-2 font-semibold">{s}</th>
                      <td className="border-b border-neutral-200 py-2">{SIZE_CHART[s].chest}</td>
                      <td className="border-b border-neutral-200 py-2">{SIZE_CHART[s].length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs">These are the shirt&apos;s own measurements. They can vary by half an inch.</p>
            </Fold>
            <Fold title="Fabric and care">
              <ul className="list-disc space-y-1 pl-4">
                <li>100% cotton, 180 GSM, pre-shrunk</li>
                <li>Regular fit, unisex, crew neck</li>
                <li>Wash cold and inside out. Do not iron on the print</li>
                <li>The pictures, including the model, are digital previews, so the printed colour and position can differ a little</li>
              </ul>
            </Fold>
          </div>
        </div>
      </div>

      <Reviews />

      <section className="py-12 sm:py-16">
        <h2 className="text-xl font-black">You may also like</h2>
        <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5">
          {TEES.filter((t) => t.slug !== tee.slug).map((t) => <li key={t.slug}><TeeCard tee={t} /></li>)}
        </ul>
      </section>
    </main>
  );
}

function Fold({ title, open = false, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group border-b border-neutral-200">
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-bold [&::-webkit-details-marker]:hidden">
        {title}<ChevronDown className="h-5 w-5 transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-5 text-sm leading-relaxed text-neutral-700">{children}</div>
    </details>
  );
}

export function Quantity({ label, qty, min, max, onChange }: { label: string; qty: number; min: number; max: number; onChange: (n: number) => void }) {
  const b = 'flex h-11 w-11 items-center justify-center hover:bg-neutral-100 disabled:text-neutral-300';
  return (
    <div className="flex items-center overflow-hidden rounded-md border border-neutral-300">
      <button type="button" aria-label={`One less ${label}`} disabled={qty <= min} onClick={() => onChange(qty - 1)} className={b}><Minus className="h-4 w-4" /></button>
      <span aria-live="polite" className="w-8 text-center text-sm font-bold">{qty}</span>
      <button type="button" aria-label={`One more ${label}`} disabled={qty >= max} onClick={() => onChange(qty + 1)} className={b}><Plus className="h-4 w-4" /></button>
    </div>
  );
}
