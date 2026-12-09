'use client';

import React from 'react';
import { createPortal } from 'react-dom';
import { Check, Plus, X } from 'lucide-react';
import { PRO_PRICE_INR } from '@/lib/pricing';

/** Shown to free users who try to customize their chest number. */
export function ChestPaywall({ open, onClose, onGoPro }: { open: boolean; onClose: () => void; onGoPro: () => void }) {
  if (!open || typeof document === 'undefined') return null;
  const perks = [
    'Pick your regiment and which writings go on your bib',
    'Shuffle where they are written, as often as you like',
    'The red + sewn on above your number',
    'Plus every PPDT, OIR, WAT, SRT and TAT set in the SSB Pack',
  ];
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="pop-in relative w-full max-w-sm overflow-hidden rounded-t-3xl border border-slate-700 bg-[#0c1220] p-6 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-red-600/20 blur-3xl" />
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 rounded-full p-1 text-slate-500 hover:text-white">
          <X className="h-5 w-5" />
        </button>
        <div className="relative space-y-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-700 text-white shadow-[0_8px_24px_-6px_rgba(220,38,38,0.7)]">
            <Plus className="h-7 w-7" strokeWidth={4} />
          </div>
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-red-400">Pro needed</p>
            <h3 className="mt-1 text-xl font-black text-white">Customize your chest number</h3>
            <p className="mt-1 text-sm text-slate-400">You earn the writings with hard work. Pro lets you decide how your bib looks.</p>
          </div>
          <ul className="space-y-2">
            {perks.map((p) => (
              <li key={p} className="flex items-start gap-2 text-[13px] text-slate-200">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> {p}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoPro();
            }}
            className="w-full rounded-xl bg-amber-500 py-3 text-sm font-black text-slate-950 shadow-[0_8px_30px_-8px_rgba(245,158,11,0.6)] hover:bg-amber-400"
          >
            Get Pro for just ₹{PRO_PRICE_INR}/month
          </button>
          <button type="button" onClick={onClose} className="w-full text-center text-xs font-bold text-slate-500 hover:text-slate-300">
            Maybe later
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
