'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Lock, LockOpen } from 'lucide-react';
import { ProInstead, SeriesCard, canBuySeries, useBuySeries, useSeries } from '@/components/ExamCards';
import { CapsuleOffer } from '@/components/CapsuleOffer';
import { MockTestInfo, SeriesInfo, isPyqTest } from '@/lib/exams';
import { PrepTiles, SubjectTiles, WeightageTile, usePrep } from '@/components/CapsuleTiles';
import { isChapterTest } from '@/lib/chapters';

// Natural order inside a tab: "Mock 2" before "Mock 10"; the newest year first for PYQs.
const byName = (a: MockTestInfo, b: MockTestInfo) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' });
const yearOf = (t: MockTestInfo) => Number(/\b(19|20)\d{2}\b/.exec(t.title)?.[0] || 0);
const byYearDesc = (a: MockTestInfo, b: MockTestInfo) => yearOf(b) - yearOf(a) || byName(a, b);

/** Stays at the top while scrolling: back, the capsule's name, and Unlock at the right. */
function TopBar({ s, reload }: { s: SeriesInfo; reload: () => void | Promise<void> }) {
  const { buy, busy, message, closed } = useBuySeries(s, reload);
  return (
    <div className="sticky top-0 z-30 -mx-4 px-4 py-3 bg-[#090D16]/95 backdrop-blur border-b border-slate-800">
      <div className="flex items-center justify-between gap-3">
        <Link href="/?tab=exam" aria-label="All exams" className="p-1.5 -ml-1.5 text-slate-300 hover:text-white"><ArrowLeft className="w-5 h-5" /></Link>
        <h1 className="flex-1 min-w-0 truncate text-base font-black text-white">{s.short} Capsule</h1>
        {canBuySeries(s) && (
          <button type="button" onClick={buy} disabled={busy} className="shrink-0 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black flex items-center gap-1.5 disabled:opacity-60">
            <LockOpen className="w-4 h-4" /> {busy ? 'Opening…' : `Unlock ₹${s.priceInr}`}
          </button>
        )}
        {s.owned && <span className="shrink-0 px-3 py-1.5 rounded-xl bg-emerald-500/15 text-xs font-black text-emerald-400">Unlocked</span>}
      </div>
      {message && <p role="status" className="mt-2 text-xs font-bold text-amber-300">{message}</p>}
      {closed && canBuySeries(s) && <ProInstead />}
    </div>
  );
}

export default function SeriesPage() {
  const id = String(useParams().series);
  const { series, error, reload } = useSeries();
  const s = series?.find((x) => x.id === id);
  const prep = usePrep(s?.id);
  const [tab, setTab] = useState<'chapter' | 'pyq' | 'mini'>('chapter');

  const row = (t: MockTestInfo) => {
    const open = t.is_free || s!.owned;
    const a = t.attempt;
    return (
      <div key={t.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className={`text-[10px] font-black px-2 py-0.5 rounded ${t.is_free ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
            {t.is_free ? 'FREE' : 'PAID'}
          </span>
          <h3 className="text-sm font-bold text-white mt-1.5">{t.title}</h3>
          <p className="text-[11px] text-slate-400">
            {t.question_count} questions · {t.duration_minutes} min
            {a?.submitted && ` · Last score ${a.score}`}
          </p>
        </div>
        {open ? (
          <Link href={`/exams/test/${t.id}?capsule=${s!.id}`} className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shrink-0">
            {!a ? 'Start' : a.submitted ? 'Result' : 'Resume'}
          </Link>
        ) : (
          <span className="px-3 py-2 rounded-lg bg-slate-800 text-slate-400 text-xs font-bold flex items-center gap-1 shrink-0">
            <Lock className="w-3.5 h-3.5" /> Locked
          </span>
        )}
      </div>
    );
  };

  return (
    <main className="max-w-3xl mx-auto px-4 pb-24 space-y-4">
      {!s && (
        <Link href="/?tab=exam" className="pt-6 inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white">
          <ArrowLeft className="w-4 h-4" /> All exams
        </Link>
      )}
      {error && <p className="text-xs text-red-300">{error}</p>}
      {!series && !error && <p className="text-xs text-slate-400">Loading…</p>}
      {series && !s && <p className="text-sm text-slate-300">Capsule not found.</p>}
      {s && (
        <>
          <TopBar s={s} reload={reload} />
          <PrepTiles s={s} prep={prep} />
          <CapsuleOffer s={s} onBought={reload} />
          {(() => {
            const chapter = s.tests.filter(isChapterTest);
            const full = s.tests.filter((t) => !isChapterTest(t));
            const mini = full.filter((t) => !isPyqTest(t)).sort(byName);
            const pyq = full.filter(isPyqTest).sort(byYearDesc);
            const tabs = [
              { key: 'chapter' as const, label: 'Chapter-wise', list: chapter },
              { key: 'pyq' as const, label: `PYQ (${pyq.length})`, list: pyq },
              { key: 'mini' as const, label: `Mini Test (${mini.length})`, list: mini },
            ];
            const cur = tabs.find((x) => x.key === tab)!;
            return (
              <section className="space-y-3 pt-2">
                <div role="tablist" className="grid grid-cols-3 gap-1 p-1.5 rounded-2xl bg-slate-900 border border-slate-800">
                  {tabs.map((x) => (
                    <button
                      key={x.key}
                      type="button"
                      role="tab"
                      aria-selected={tab === x.key}
                      onClick={() => setTab(x.key)}
                      className={`py-3 text-sm px-1 rounded-xl leading-tight font-black ${tab === x.key ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
                    >
                      {x.label}
                    </button>
                  ))}
                </div>
                {tab === 'chapter' ? (
                  <><SubjectTiles s={s} prep={prep} row={row} /><WeightageTile seriesId={s.id} /></>
                ) : cur.list.length === 0 ? (
                  <p className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400">Coming soon.</p>
                ) : (
                  cur.list.map(row)
                )}
              </section>
            );
          })()}
          <h2 className="pt-4 text-sm font-black text-white">What is inside this capsule</h2>
          <SeriesCard s={s} detail={false} onBought={reload} />
        </>
      )}
    </main>
  );
}
