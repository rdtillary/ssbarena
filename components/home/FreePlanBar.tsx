'use client';

import React from 'react';
import { Gift, Sparkles } from 'lucide-react';

interface Props {
  used: number;
  total: number;
  lockedCount: number;
  onUpgrade: () => void;
}

/** "You are on the free plan" strip with a progress bar of free tests tried. */
export function FreePlanBar({ used, total, lockedCount, onUpgrade }: Props) {
  const done = total > 0 && used >= total;
  const pct = total ? Math.min(100, Math.round((used / total) * 100)) : 0;

  return (
    <section
      aria-label="Your free plan"
      className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 ${
        done ? 'border-amber-500/50 bg-amber-500/10' : 'border-slate-800 bg-slate-900'
      }`}
    >
      <div className="flex-1 min-w-0">
        <p className="flex items-center gap-2 text-sm font-bold text-white">
          <Gift className="w-4 h-4 text-emerald-400 shrink-0" />
          {done
            ? 'You have tried every free test. Nice work!'
            : used === 0
            ? 'You are on the free plan. Start with a free PPDT or OIR.'
            : `You have tried ${used} of ${total} free tests.`}
        </p>
        <div className="mt-2.5 h-2 rounded-full bg-slate-800 overflow-hidden" aria-hidden>
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-[width] duration-700"
            style={{ width: `${Math.max(pct, 4)}%` }}
          />
        </div>
        {lockedCount > 0 && (
          <p className="mt-2 text-xs text-slate-400">
            {lockedCount}+ more PPDT pictures and OIR sets are waiting in Pro.
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onUpgrade}
        className="shrink-0 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black flex items-center justify-center gap-1.5"
      >
        <Sparkles className="w-4 h-4" /> {done ? 'Unlock everything' : 'See plans'}
      </button>
    </section>
  );
}
