import Link from 'next/link';
import { CheckCircle2, ChevronRight, Package } from 'lucide-react';
import { MINI_PACKS } from '@/lib/mini-packs';

/** The "Mini Packs" tab: small one-time packs, listed from lib/mini-packs.ts. */
export function MiniPacksSection() {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-black text-white flex items-center gap-2">
          <Package className="w-5 h-5 text-amber-400" /> Mini Packs
        </h2>
        <p className="text-sm text-slate-400">Small one-time packs. Pay once, keep it.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {MINI_PACKS.map((p) => (
          <Link
            key={p.id}
            href={p.href}
            className="group flex gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 transition hover:border-amber-500/60"
          >
            {p.cover && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={p.cover}
                alt=""
                className="w-24 sm:w-28 shrink-0 self-start rounded-lg border border-slate-700 object-cover aspect-[497/703]"
              />
            )}
            <div className="min-w-0 flex-1 flex flex-col gap-2">
              {p.tag && (
                <span className="self-start rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-400">
                  {p.tag}
                </span>
              )}
              <h3 className="font-black text-white leading-snug">{p.title}</h3>
              <p className="text-sm text-slate-400">{p.blurb}</p>
              <ul className="space-y-1">
                {p.points.map((pt) => (
                  <li key={pt} className="flex gap-1.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400 mt-0.5" /> {pt}
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex items-center justify-between pt-1">
                <span className="text-2xl font-black text-white">₹{p.priceInr}</span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-black text-slate-950 group-hover:bg-amber-400">
                  View pack <ChevronRight className="w-4 h-4" />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
