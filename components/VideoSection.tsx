'use client';

import React, { useState } from 'react';
import { Play } from 'lucide-react';

const VIDEO_ID = '7Q63UvNr4PQ';

/** YouTube video that loads only when tapped, so it does not slow the home page. */
export function VideoSection() {
  const [playing, setPlaying] = useState(false);
  return (
    <section aria-label="Watch SSB Arena" className="space-y-4">
      <div className="text-center">
        <span className="inline-block px-3 py-1 rounded-full bg-amber-500/15 text-amber-400 text-[10px] font-black tracking-[0.2em]">
          WATCH
        </span>
        <h2 className="mt-2.5 text-xl sm:text-2xl font-black text-white">See SSB Arena in action</h2>
      </div>
      <div className="relative mx-auto max-w-3xl aspect-video overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-[0_20px_60px_-20px_rgba(245,158,11,0.25)]">
        {playing ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0&modestbranding=1`}
            title="SSB Arena video"
            allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label="Play the SSB Arena video"
            className="group absolute inset-0 h-full w-full"
          >
            <img
              src={`https://i.ytimg.com/vi/${VIDEO_ID}/hqdefault.jpg`}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <span className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/10 to-transparent" />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-500 text-slate-950 shadow-xl ring-8 ring-amber-500/25 transition-transform group-hover:scale-110">
                <Play className="ml-1 h-7 w-7 fill-current" />
              </span>
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
