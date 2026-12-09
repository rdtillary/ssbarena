'use client';

import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { useSiteStats } from '@/lib/use-site-stats';

const DIGITS = '0123456789';
const SPINS = 3; // full turns of each reel before it stops

/** One slot-machine reel that spins and stops on `digit`. */
function Reel({ digit, index, spin }: { digit: number; index: number; spin: boolean }) {
  const stop = SPINS * 10 + digit;
  return (
    <span className="slot-reel" aria-hidden="true">
      <span
        className="slot-strip"
        style={{
          transform: `translateY(-${spin ? stop : 0}em)`,
          transitionDuration: `${1.4 + index * 0.35}s`,
        }}
      >
        {Array.from({ length: stop + 1 }, (_, i) => (
          <span key={i}>{DIGITS[i % 10]}</span>
        ))}
      </span>
    </span>
  );
}

/** Real number of registered students, rolled in like a slot machine on page load. */
export function StudentCounter() {
  const stats = useSiteStats();
  const [spin, setSpin] = useState(false);
  const n = stats?.students ?? null;

  useEffect(() => {
    if (n === null) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setSpin(true)));
    return () => cancelAnimationFrame(id);
  }, [n]);

  if (n === null) return null;
  const text = n.toLocaleString('en-IN');
  let reel = 0;

  return (
    <div className="student-counter mx-auto flex w-fit shrink-0 items-center gap-3 rounded-2xl border border-amber-500/40 bg-slate-900/80 px-4 py-2.5">
      <Users className="w-5 h-5 shrink-0 text-amber-400" />
      <p className="flex items-center gap-2 text-sm font-bold text-slate-200">
        <span className="sr-only">{text}</span>
        <span className="slot-number">
          {text.split('').map((ch, i) =>
            /\d/.test(ch) ? (
              <Reel key={i} digit={Number(ch)} index={reel++} spin={spin} />
            ) : (
              <span key={i} aria-hidden="true" className="slot-sep">{ch}</span>
            )
          )}
        </span>
        <span>students are using SSB Arena</span>
      </p>
    </div>
  );
}
