import React from 'react';
import { Award, MapPin, Sparkles } from 'lucide-react';
import { RecommendedCandidate } from '@/lib/types';
import { mediaUrl } from '@/lib/media';

/** One recommended candidate per slide: a large portrait with name and SSB centre. */
export function RecommendedSlide({ candidate }: { candidate?: RecommendedCandidate }) {
  return (
    <section className="relative h-full overflow-hidden rounded-2xl border border-amber-500/20 bg-[#0B1120]">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-500/15 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-16 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '18px 18px' }}
      />

      {!candidate ? (
        <p className="relative p-8 text-sm text-slate-400">Recommended candidates will appear here soon.</p>
      ) : (
        <div className="relative flex items-center gap-5 p-5 pb-11 sm:gap-9 sm:p-9 sm:pb-12">
          <div className="relative w-[42%] max-w-[250px] shrink-0">
            <div aria-hidden className="absolute -inset-2 rounded-[28px] bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 opacity-70 blur-md" />
            <div className="relative rounded-[24px] bg-gradient-to-br from-amber-200 via-amber-500 to-amber-700 p-[3px]">
              <div className="aspect-[4/5] overflow-hidden rounded-[21px] bg-slate-800">
                <img src={mediaUrl(candidate.photo_url)} alt={candidate.name} className="h-full w-full object-cover" />
              </div>
            </div>
            <span className="absolute -bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-slate-950 px-3 py-1 text-[10px] font-black tracking-widest text-amber-300 ring-1 ring-amber-500/50">
              <Award className="h-3 w-3" /> RECOMMENDED
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[10px] font-black tracking-[0.25em] text-amber-400/90">
              <Sparkles className="h-3 w-3" /> SSB SUCCESS STORY
            </p>
            <h3 className="mt-2 text-2xl font-black leading-[1.05] text-white sm:text-4xl">{candidate.name}</h3>
            <div className="mt-3 h-[3px] w-14 rounded-full bg-gradient-to-r from-amber-400 to-transparent" />
            <p className="mt-3 inline-flex max-w-full items-start gap-1.5 rounded-2xl border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-bold leading-snug text-slate-100 sm:text-sm">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>{candidate.ssb_name}</span>
            </p>
            <p className="mt-4 hidden text-sm font-medium text-slate-400 sm:block">Your name could be next.</p>
          </div>
        </div>
      )}
    </section>
  );
}
