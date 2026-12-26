'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { SIZES, SIZE_CHART, TEE_PRICE_INR, TEE_VIEWS, VIEW_ALT, inr, teeImage, type Size, type TeeProduct } from '@/lib/shop';
import { useBag } from './cart';

export function ProductView({ tee }: { tee: TeeProduct }) {
  const { add, config } = useBag();
  const [size, setSize] = useState<Size | null>(null);
  const [needSize, setNeedSize] = useState(false);
  const [added, setAdded] = useState(false);
  const [view, setView] = useState(0);
  const strip = useRef<HTMLDivElement>(null);

  const show = (i: number) => {
    const el = strip.current;
    el?.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };

  const addToBag = () => {
    if (!size) return setNeedSize(true);
    add(tee.slug, size);
    setAdded(true);
  };

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-4 md:grid md:grid-cols-[1.15fr_1fr] md:gap-10 md:pt-10">
      <div className="min-w-0">
        <div
          ref={strip}
          onScroll={(e) => setView(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
          className="flex snap-x snap-mandatory overflow-x-auto rounded-lg bg-slate-800 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {TEE_VIEWS.map((v, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={v} src={teeImage(tee.slug, v)} alt={`${tee.name}, ${VIEW_ALT[v]}`} width={1200} height={1200} loading={i ? 'lazy' : 'eager'} className="aspect-square w-full shrink-0 snap-center object-cover" />
          ))}
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2 sm:gap-3">
          {TEE_VIEWS.map((v, i) => (
            <button key={v} type="button" onClick={() => show(i)} aria-label={`Show ${VIEW_ALT[v]}`} aria-current={view === i} className={`overflow-hidden rounded-md border-2 ${view === i ? 'border-white' : 'border-transparent opacity-60 hover:opacity-100'}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={teeImage(tee.slug, v, true)} alt="" width={600} height={600} className="aspect-square w-full object-cover" />
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 md:mt-0">
        <h1 className="text-2xl font-black text-white sm:text-3xl">{tee.name}</h1>
        <p className="mt-1 text-slate-400">{tee.line}</p>
        <p className="mt-4 text-xl font-bold text-white">{inr(TEE_PRICE_INR)}</p>
        <p className="text-xs text-slate-400">Taxes included. Delivery is added at checkout.</p>

        <fieldset className="mt-6">
          <legend className="text-sm font-bold text-white">Size{size ? `: ${size}` : ''}</legend>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {SIZES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={size === s}
                onClick={() => { setSize(s); setNeedSize(false); setAdded(false); }}
                className={`h-12 rounded-md border text-sm font-bold ${size === s ? 'border-white bg-white text-slate-950' : 'border-slate-600 text-slate-200 hover:border-white'}`}
              >
                {s}
              </button>
            ))}
          </div>
          <p role="status" className={`mt-2 text-xs ${needSize ? 'font-bold text-red-400' : 'text-slate-400'}`}>
            {needSize ? 'Choose a size first.' : size ? `Chest ${SIZE_CHART[size].chest} in, length ${SIZE_CHART[size].length} in (the shirt, not your body).` : 'Measure a T-shirt you already like and match it to the chart below.'}
          </p>
        </fieldset>

        {config && !config.canBuy ? (
          <p className="mt-5 rounded-md border border-slate-700 px-4 py-4 text-center text-sm font-bold text-slate-200">Orders open soon</p>
        ) : added ? (
          <div className="mt-5 grid grid-cols-2 gap-2">
            <Link href="/shop" className="flex h-12 items-center justify-center rounded-md border border-slate-600 text-sm font-bold text-white hover:border-white">Keep looking</Link>
            <Link href="/shop/checkout" className="flex h-12 items-center justify-center rounded-md bg-amber-500 text-sm font-black text-slate-950 hover:bg-amber-400">Added. Checkout</Link>
          </div>
        ) : (
          <button type="button" disabled={!config} onClick={addToBag} className="mt-5 h-12 w-full rounded-md bg-amber-500 text-sm font-black text-slate-950 hover:bg-amber-400 disabled:opacity-50">
            Add to bag
          </button>
        )}

        <p className="mt-8 leading-relaxed text-slate-300">{tee.story}</p>
        <ul className="mt-4 space-y-1.5 text-sm text-slate-400">
          <li>100% cotton, 180 GSM, pre-shrunk, regular fit, unisex</li>
          <li>Printed only after you order, so it takes about 4 to 8 days to reach you</li>
          <li>Wash cold and inside out. Do not iron on the print</li>
        </ul>

        <h2 className="mt-8 text-sm font-bold text-white">Size chart (inches)</h2>
        <table className="mt-2 w-full text-left text-sm tabular-nums text-slate-300 [text-shadow:none]">
          <thead className="text-xs text-slate-400">
            <tr>{['Size', 'Chest', 'Length'].map((h) => <th key={h} scope="col" className="border-b border-slate-700 py-2 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody>
            {SIZES.map((s) => (
              <tr key={s} className={size === s ? 'font-bold text-white' : ''}>
                <th scope="row" className="border-b border-slate-800 py-2 font-semibold">{s}</th>
                <td className="border-b border-slate-800 py-2">{SIZE_CHART[s].chest}</td>
                <td className="border-b border-slate-800 py-2">{SIZE_CHART[s].length}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          Shirts can vary by half an inch. The pictures are digital previews, so the printed colour and position can differ a little.
          Damaged, misprinted or wrong item? Tell us within 5 days and we will replace it. <Link href="/refund-policy#tshirts" className="underline hover:text-white">Returns policy</Link>
        </p>
      </div>
    </main>
  );
}
