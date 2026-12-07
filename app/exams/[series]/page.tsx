'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Lock } from 'lucide-react';
import { SeriesCard, useSeries } from '@/components/ExamCards';
import { MockTestInfo } from '@/lib/exams';

// A test counts as a Mock PYQ when its title or paper mentions PYQ / previous year; everything else is a mini test.
const isPyq = (t: MockTestInfo) => /pyq|previous\s*year|past\s*paper/i.test(`${t.title} ${t.paper}`);

export default function SeriesPage() {
  const id = String(useParams().series);
  const { series, error, reload } = useSeries();
  const s = series?.find((x) => x.id === id);
  const [tab, setTab] = useState<'mini' | 'pyq'>('mini');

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
          <Link href={`/exams/test/${t.id}`} className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shrink-0">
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
    <main className="max-w-3xl mx-auto px-4 py-6 pb-24 space-y-4">
      <Link href="/?tab=exam" className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white">
        <ArrowLeft className="w-4 h-4" /> All exams
      </Link>
      {error && <p className="text-xs text-red-300">{error}</p>}
      {!series && !error && <p className="text-xs text-slate-400">Loading…</p>}
      {series && !s && <p className="text-sm text-slate-300">Test series not found.</p>}
      {s && (
        <>
          <SeriesCard s={s} detail={false} onBought={reload} />
          {s.owned && <p className="text-xs font-bold text-emerald-400">Unlocked till your exam day.</p>}
          {(() => {
            const mini = s.tests.filter((t) => !isPyq(t));
            const pyq = s.tests.filter(isPyq);
            const tabs = [
              { key: 'mini' as const, label: 'Mini Mocks', list: mini },
              { key: 'pyq' as const, label: 'Previous Year Questions', list: pyq },
            ];
            const cur = tabs.find((x) => x.key === tab)!;
            return (
              <section className="space-y-3 pt-2">
                <div role="tablist" className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
                  {tabs.map((x) => (
                    <button
                      key={x.key}
                      type="button"
                      role="tab"
                      aria-selected={tab === x.key}
                      onClick={() => setTab(x.key)}
                      className={`py-2.5 rounded-lg text-xs font-black ${tab === x.key ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
                    >
                      {x.label} ({x.list.length})
                    </button>
                  ))}
                </div>
                {cur.list.length === 0 ? (
                  <p className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400">Coming soon.</p>
                ) : (
                  cur.list.map(row)
                )}
              </section>
            );
          })()}
        </>
      )}
    </main>
  );
}
