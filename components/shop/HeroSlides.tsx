'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { TEES, VIEW_ALT, teeImage } from '@/lib/shop';

const EVERY_MS = 3500;

/** Close-ups of every print, one after another. Stops moving for good once the visitor touches it. */
export function HeroSlides() {
  const strip = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(true);

  const show = (i: number) => {
    const el = strip.current;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el?.scrollTo({ left: i * el.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  };

  useEffect(() => {
    if (!auto || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => show((at + 1) % TEES.length), EVERY_MS);
    return () => clearTimeout(t);
  }, [at, auto]);

  const stop = () => setAuto(false);

  return (
    <div role="group" aria-roledescription="carousel" aria-label="Close-ups of the designs" className="min-w-0 md:order-last" onPointerDown={stop} onWheel={stop} onFocus={stop}>
      <div
        ref={strip}
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {TEES.map((t, i) => (
          <Link key={t.slug} href={`/shop/${t.slug}`} className="w-full shrink-0 snap-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={teeImage(t.slug, 'close')} alt={`${t.name} T-shirt, ${VIEW_ALT.close}`} width={1200} height={1200} loading={i > 1 ? 'lazy' : 'eager'} className="aspect-[5/4] w-full object-cover md:aspect-square" />
          </Link>
        ))}
      </div>
      <div className="flex items-center justify-between px-4 pt-1 md:pb-2">
        <p className="text-sm font-bold text-neutral-300">{TEES[at].name}</p>
        <div className="-mr-2 flex">
          {TEES.map((t, i) => (
            <button key={t.slug} type="button" onClick={() => show(i)} aria-label={`Show ${t.name}`} aria-current={at === i} className="flex h-11 w-8 items-center justify-center">
              <span className={`h-2 rounded-full transition-all ${at === i ? 'w-5 bg-white' : 'w-2 bg-neutral-600'}`} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
