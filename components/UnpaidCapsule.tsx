'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import type { SeriesInfo } from '@/lib/exams';
import { PRO_PRICE_INR } from '@/lib/pricing';

const KEY = 'ssb_unpaid_capsule_closed';

/** For someone who opened a capsule's checkout and did not pay. Closing it hides it for that capsule for good. */
export function UnpaidCapsule({ series }: { series: SeriesInfo[] }) {
  const [closed, setClosed] = useState<string[] | null>(null);
  useEffect(() => {
    try {
      setClosed(JSON.parse(localStorage.getItem(KEY) || '[]'));
    } catch {
      setClosed([]);
    }
  }, []);
  const s = closed && series.find((x) => x.unpaid && !x.owned && !closed.includes(x.id));
  if (!s) return null;
  const close = () => {
    const next = [...closed, s.id];
    setClosed(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  };
  return (
    <div className="relative rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 pr-10">
      <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
      <p className="text-sm font-black text-white">Still thinking about the {s.short} capsule?</p>
      <p className="mt-1 text-xs text-slate-300">
        It is ₹{s.priceInr} until the exam. Pro at ₹{PRO_PRICE_INR} a month opens it too, for as long as Pro is active.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href="/?buy=pro" onClick={(e) => { e.preventDefault(); window.location.assign('/?buy=pro'); }} className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-black text-slate-950">Start with ₹{PRO_PRICE_INR}</Link>
        <Link href={`/exams/${s.id}`} className="rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-black text-white">Open the capsule</Link>
      </div>
    </div>
  );
}
