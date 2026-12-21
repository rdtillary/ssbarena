'use client';

import React from 'react';
import { createPortal } from 'react-dom';
import { Check, Sparkles, X } from 'lucide-react';
import { PRO_PRICE_INR } from '@/lib/pricing';

/** Asked once a day, after the 5th news card, to free users: Pro yes or no. */
export function CaProPrompt({ open, onYes, onNo }: { open: boolean; onYes: () => void; onNo: () => void }) {
  if (!open || typeof document === 'undefined') return null;
  const perks = [
    '15 fresh defence news cards + a 10-question quiz every morning at 6 AM',
    'Every past day of current affairs, saved for revision',
    'All PPDT, OIR, TAT, WAT & SRT sets',
    'OLQ report on all 15 qualities + unlimited Lecturette practice',
    'NDA, CDS & AFCAT exam capsules while your plan is active',
  ];
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onNo}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ca-pro-title"
        className="pop-in relative w-full max-w-sm overflow-hidden rounded-t-3xl border border-amber-500/40 bg-[#0c1220] p-6 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-amber-500/20 blur-3xl" />
        <button type="button" onClick={onNo} aria-label="Close" className="absolute right-4 top-4 rounded-full p-1 text-slate-500 hover:text-white">
          <X className="h-5 w-5" />
        </button>
        <div className="relative space-y-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500 text-slate-950">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-400">5 cards done 🔥</p>
            <h3 id="ca-pro-title" className="mt-1 text-xl font-black text-white">Want this every day? Get Pro</h3>
            <p className="mt-1 text-sm text-slate-400">Today is free. From tomorrow the daily cards are part of Pro. Here is what you get:</p>
          </div>
          <ul className="space-y-2">
            {perks.map((p) => (
              <li key={p} className="flex items-start gap-2 text-[13px] text-slate-200">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> {p}
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <button type="button" onClick={onNo} className="flex-1 rounded-xl bg-slate-800 py-3 text-sm font-bold text-slate-200 hover:bg-slate-700">
              No, later
            </button>
            <button
              type="button"
              onClick={onYes}
              className="flex-[1.6] rounded-xl bg-amber-500 py-3 text-sm font-black text-slate-950 shadow-[0_8px_30px_-8px_rgba(245,158,11,0.6)] hover:bg-amber-400"
            >
              Yes, ₹{PRO_PRICE_INR}/month
            </button>
          </div>
          <p className="text-center text-[11px] text-slate-500">Cancel any time. Your free cards keep going if you say no.</p>
        </div>
      </div>
    </div>,
    document.body
  );
}
