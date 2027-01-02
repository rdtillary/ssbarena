'use client';

import React from 'react';
import Link from 'next/link';
import { useBrand } from '@/components/institute/BrandProvider';
import { canBuySeries, useBuySeries, useSeries } from '@/components/ExamCards';
import { testsSource, type SeriesInfo } from '@/lib/exams';
import { PRO_PRICE_INR } from '@/lib/pricing';

/** The two ways to open a capsule's locked tests, side by side. Hidden once it is open. */
export function CapsuleOffer({ s, onBought }: { s: SeriesInfo; onBought: () => void | Promise<void> }) {
  const { ready, brand } = useBrand();
  const { buy, busy, message } = useBuySeries(s, onBought);
  if (!ready || brand || !canBuySeries(s)) return null;
  const box = 'flex flex-col rounded-xl border bg-slate-950 p-3';
  return (
    <section className="rounded-2xl border border-amber-500/40 bg-slate-900 p-4">
      <h2 className="text-sm font-black text-white">Two ways to open all the tests</h2>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className={`${box} border-slate-700`}>
          <p className="text-xs font-bold text-slate-300">This capsule</p>
          <p className="text-xl font-black text-white">₹{s.priceInr}</p>
          <p className="mt-1 mb-3 text-[11px] leading-snug text-slate-400">Paid once. {s.short} tests and SSB Pro until the exam.</p>
          <button type="button" onClick={buy} disabled={busy} className="mt-auto rounded-lg bg-slate-700 py-2.5 text-xs font-black text-white hover:bg-slate-600 disabled:opacity-60">
            {busy ? 'Opening…' : 'Buy capsule'}
          </button>
        </div>
        <div className={`${box} border-amber-500/60`}>
          <p className="text-xs font-bold text-amber-400">Pro, every capsule</p>
          <p className="text-xl font-black text-white">₹{PRO_PRICE_INR}<span className="text-xs text-slate-400"> / month</span></p>
          <p className="mt-1 mb-3 text-[11px] leading-snug text-slate-400">All capsules and SSB tests while it is active. Autopay, cancel any time.</p>
          <Link href="/?buy=pro" className="mt-auto rounded-lg bg-amber-500 py-2.5 text-center text-xs font-black text-slate-950 hover:bg-amber-400">
            Start with ₹{PRO_PRICE_INR}
          </Link>
        </div>
      </div>
      {message && <p role="status" className="mt-2 text-xs font-bold text-amber-300">{message}</p>}
    </section>
  );
}

/** The same offer where only the capsule's id is known, such as a test result. */
export function CapsuleOfferFor({ seriesId }: { seriesId: string }) {
  const { series, reload } = useSeries();
  const s = series?.find((x) => x.id === seriesId);
  // CDS IMA and OTA share their tests: owning either one is enough here.
  const open = series?.some((x) => x.owned && testsSource(x.id) === testsSource(seriesId));
  return s && !open ? <CapsuleOffer s={s} onBought={reload} /> : null;
}
