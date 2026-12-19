'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Lock } from 'lucide-react';
import { ENGLISH_WEEKS, SESSION_PLAN, titlesFor } from '@/lib/packs';
import { usePackBuy, usePacks } from '@/components/PackBuy';
import { PackSignIn } from '@/components/PackSignIn';

export default function PackOverviewPage() {
  const id = String(useParams().pack);
  const { packs, error, load, pending } = usePacks();
  useEffect(() => {
    load();
  }, []);
  const p = packs?.find((x) => x.id === id);
  const titles = titlesFor(id);
  const { buy, busy, message } = usePackBuy(id, p ? `${p.title} (${p.days} days)` : 'Mini pack', load);

  return (
    <main className="max-w-3xl mx-auto px-4 py-6 pb-24 space-y-5">
      <Link href="/?tab=packs" className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white">
        <ArrowLeft className="w-4 h-4" /> All mini packs
      </Link>
      {error && <p className="text-xs text-red-300">{error}</p>}
      {!packs && !error && <p className="text-xs text-slate-400">Loading…</p>}
      {packs && !p && <p className="text-sm text-slate-300">Pack not found.</p>}

      {p && (
        <>
          <section className="p-5 rounded-2xl bg-gradient-to-br from-amber-500/15 via-slate-900 to-slate-950 border border-slate-800 space-y-3">
            <h1 className="text-2xl font-black text-white">{p.title}</h1>
            <p className="text-sm text-slate-300">{p.tagline}</p>
            <div className="flex flex-wrap gap-2 text-[11px] font-bold">
              {SESSION_PLAN.map((s) => (
                <span key={s.key} className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300">
                  {s.label} · {s.minutes} min
                </span>
              ))}
            </div>
            {p.owned ? (
              <p className="text-xs font-bold text-emerald-400">Unlocked. {p.completed.length} of {p.days} days complete.</p>
            ) : pending ? (
              <PackSignIn onDone={() => window.location.reload()} />
            ) : (
              <>
                {message && <p role="status" className="p-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-amber-300">{message}</p>}
                <button type="button" onClick={buy} disabled={busy} className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black disabled:opacity-50">
                  {busy ? 'Opening Razorpay...' : `Unlock all ${p.days} days for ₹${p.priceInr}`}
                </button>
                <p className="text-[11px] text-slate-500 text-center">Day 1 is free to try. One-time payment, no renewal.</p>
              </>
            )}
          </section>

          {ENGLISH_WEEKS.map((w) => (
            <section key={w.title} className="space-y-2">
              <h2 className="text-sm font-black text-white">{w.title}</h2>
              <div className="grid sm:grid-cols-2 gap-2">
                {Array.from({ length: w.to - w.from + 1 }, (_, k) => w.from + k).map((n) => {
                  const open = p.owned || p.freeDays.includes(n);
                  const done = p.completed.includes(n);
                  return (
                    <Link
                      key={n}
                      href={`/packs/${p.id}/day/${n}`}
                      className="p-3 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500/50 flex items-center gap-3"
                    >
                      <span className={`w-9 h-9 shrink-0 rounded-lg flex items-center justify-center text-xs font-black ${done ? 'bg-emerald-500 text-slate-950' : open ? 'bg-amber-500/15 text-amber-400' : 'bg-slate-800 text-slate-500'}`}>
                        {done ? <CheckCircle2 className="w-4 h-4" /> : n}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[10px] font-bold uppercase text-slate-500">Day {n}</span>
                        <span className="block text-sm font-bold text-white truncate">{titles[n - 1]}</span>
                      </span>
                      {!open && <Lock className="w-4 h-4 text-slate-500 shrink-0" />}
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}
    </main>
  );
}
