'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight, Newspaper } from 'lucide-react';

/** Big "NEW" entry to the daily Current Affairs swipe cards, above the SSB drills on home. */
export function CurrentAffairsButton() {
  return (
    <Link
      href="/current-affairs"
      className="group relative isolate block overflow-hidden rounded-2xl border border-amber-500/50 bg-gradient-to-br from-amber-500/25 via-slate-900 to-emerald-700/20 p-5 sm:p-6 shadow-lg shadow-amber-500/10 hover:border-amber-400 transition"
    >
      <span aria-hidden className="ca-shine absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent -z-10" />
      <div className="flex items-center gap-4">
        {/* little stack of cards */}
        <div className="relative w-16 h-20 sm:w-20 sm:h-24 shrink-0" aria-hidden>
          <div className="absolute inset-0 rounded-xl bg-slate-700 rotate-[-10deg] translate-x-[-4px]" />
          <div className="absolute inset-0 rounded-xl bg-slate-600 rotate-[6deg] translate-x-[4px]" />
          <div className="absolute inset-0 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 flex items-center justify-center group-hover:-rotate-6 group-hover:translate-x-2 transition-transform duration-300">
            <Newspaper className="w-8 h-8 text-slate-950" />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded-md bg-red-500 text-white text-[10px] font-black tracking-widest animate-pulse">NEW</span>
            <span className="text-[11px] font-bold text-amber-300">Every day · 6 AM</span>
          </div>
          <p className="text-xl sm:text-2xl font-black text-white leading-tight">Daily Current Affairs</p>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">15 swipe cards with an SSB angle + a quick quiz. Swipe right to save.</p>
        </div>
        <ChevronRight className="w-6 h-6 text-amber-400 shrink-0 group-hover:translate-x-1 transition-transform" />
      </div>
    </Link>
  );
}
