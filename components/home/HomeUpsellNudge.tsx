'use client';

import React, { useEffect, useState } from 'react';
import { X, Sparkles } from 'lucide-react';

const KEY = 'ssb_home_nudge_at';
const EVERY_MS = 3 * 24 * 60 * 60 * 1000; // at most once every 3 days
const DELAY_MS = 40_000; // after 40 seconds on the home page

interface Props {
  enabled: boolean;
  triedCount: number;
  onSeePlans: () => void;
}

/**
 * A small card that slides up from the bottom, never a blocking modal.
 * Free users only, at most once every three days.
 */
export function HomeUpsellNudge({ enabled, triedCount, onSeePlans }: Props) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let last = 0;
    try {
      last = Number(localStorage.getItem(KEY) || 0);
    } catch {}
    if (Date.now() - last < EVERY_MS) return;
    const t = setTimeout(() => {
      setShow(true);
      try {
        localStorage.setItem(KEY, String(Date.now()));
      } catch {}
    }, DELAY_MS);
    return () => clearTimeout(t);
  }, [enabled]);

  if (!enabled || !show) return null;

  return (
    <div
      role="dialog"
      aria-label="Upgrade suggestion"
      className="nudge-in fixed z-[45] inset-x-3 bottom-[4.5rem] lg:bottom-6 lg:left-auto lg:right-6 lg:w-96 rounded-2xl border border-amber-500/40 bg-slate-900 p-4 shadow-2xl shadow-black/60"
    >
      <button
        type="button"
        onClick={() => setShow(false)}
        aria-label="Close"
        className="absolute top-2.5 right-2.5 p-1 text-slate-400 hover:text-white"
      >
        <X className="w-4 h-4" />
      </button>
      <p className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
        <Sparkles className="w-3.5 h-3.5" /> {triedCount > 0 ? 'Enjoying the practice?' : 'Before you start'}
      </p>
      <p className="mt-1 pr-5 text-sm font-bold text-white">
        {triedCount > 0
          ? `You have done ${triedCount} drill${triedCount === 1 ? '' : 's'}. Pro opens every set, plus OLQ reports on your stories.`
          : 'Every drill has free sets. Pro opens all of them, plus OLQ reports.'}
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => {
            setShow(false);
            onSeePlans();
          }}
          className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black"
        >
          See plans
        </button>
        <button
          type="button"
          onClick={() => setShow(false)}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold"
        >
          Not now
        </button>
      </div>
    </div>
  );
}
