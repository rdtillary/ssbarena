'use client';

import React from 'react';
import { Lock } from 'lucide-react';
import { PPDTScenario } from '@/lib/types';
import { mediaUrl } from '@/lib/media';

interface Props {
  locked: PPDTScenario[];
  onUnlock: () => void;
}

/** A row of blurred Pro PPDT pictures: a peek at what Pro unlocks. */
export function LockedPreview({ locked, onUnlock }: Props) {
  const withImages = locked.filter((s) => s.image_url).slice(0, 8);
  if (locked.length === 0 || withImages.length === 0) return null;

  return (
    <section aria-labelledby="locked-title" className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="locked-title" className="text-lg font-black text-white">
            {locked.length} more PPDT pictures in Pro
          </h2>
          <p className="text-sm text-slate-400">Ambiguous and high-pressure scenes, like the real board.</p>
        </div>
        <button type="button" onClick={onUnlock} className="shrink-0 text-sm font-bold text-amber-400 hover:underline">
          Unlock →
        </button>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 snap-x">
        {withImages.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={onUnlock}
            aria-label={`Unlock ${s.title}`}
            className="locked-thumb group relative shrink-0 snap-start w-40 sm:w-48 aspect-[4/3] rounded-xl overflow-hidden ring-1 ring-white/10"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={mediaUrl(s.image_url, { thumb: true })}
              alt=""
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover grayscale blur-[6px] scale-110 group-hover:blur-[3px] transition-[filter] duration-500"
            />
            <span className="absolute inset-0 bg-slate-950/45" />
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-white">
              <span className="w-9 h-9 rounded-full bg-slate-950/70 border border-amber-400/50 flex items-center justify-center">
                <Lock className="w-4 h-4 text-amber-400" />
              </span>
              <span className="text-xs font-bold">{s.difficulty}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
