'use client';

import React, { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { getTee } from '@/lib/shop';

type Review = { id: string; tee: string; name: string; stars: number; body: string; free: boolean; photo: string | null };
type Data = { count: number; average: number; reviews: Review[] };

export function Stars({ n, className = 'h-4 w-4' }: { n: number; className?: string }) {
  return (
    <span role="img" aria-label={`${n} out of 5 stars`} className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} aria-hidden className={`${className} ${i <= Math.round(n) ? 'fill-amber-500 text-amber-500' : 'fill-neutral-200 text-neutral-200'}`} />)}
    </span>
  );
}

/** What buyers wrote about any of the T-shirts. Nothing shows until the first review is in. */
export function Reviews() {
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => {
    fetch('/api/shop/review', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then(setD).catch(() => {});
  }, []);
  if (!d?.count) return null;
  return (
    <section aria-labelledby="reviews-title" className="pt-12 sm:pt-16">
      <h2 id="reviews-title" className="text-2xl font-black">Reviews</h2>
      <p className="mt-2 flex items-center gap-2 text-sm text-neutral-600"><Stars n={d.average} className="h-5 w-5" /><span><b className="text-neutral-950">{d.average.toFixed(1)}</b> from {d.count} {d.count === 1 ? 'review' : 'reviews'}</span></p>
      <ul tabIndex={0} aria-label="Reviews, scroll sideways" className="-mx-4 mt-5 flex items-start snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-3">
        {d.reviews.map((r) => (
          <li key={r.id} className="flex w-[78%] max-w-[320px] shrink-0 snap-start flex-col rounded-lg border border-neutral-200 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {r.photo && <img src={r.photo} alt={`Photo from ${r.name}`} loading="lazy" className="mb-3 aspect-square w-full rounded-md object-cover" />}
            <Stars n={r.stars} />
            {r.body && <p className="mt-2 break-words text-sm leading-relaxed text-neutral-800">{r.body}</p>}
            <p className="mt-auto pt-3 text-sm font-bold">{r.name}</p>
            <p className="text-xs text-neutral-600">{getTee(r.tee)?.name || 'T-shirt'}, {r.free ? 'got it free with the Lifetime Pass' : 'verified buyer'}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
