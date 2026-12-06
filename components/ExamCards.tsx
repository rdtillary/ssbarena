'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { GraduationCap, Languages, Zap } from 'lucide-react';
import { SeriesInfo, seriesOpen } from '@/lib/exams';

const examDay = (d: string) =>
  new Date(`${d}T00:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

export function SeriesCard({ s, detail = true }: { s: SeriesInfo; detail?: boolean }) {
  const [more, setMore] = useState(false);
  const papers = Array.from(new Set(s.tests.map((t) => t.paper)));
  const free = s.tests.filter((t) => t.is_free).length;

  return (
    <article className="flex flex-col rounded-2xl overflow-hidden bg-white text-slate-900 border border-slate-200 shadow-lg">
      <div className="p-4 pb-3 bg-gradient-to-b from-violet-200 to-white">
        <div className="flex items-start justify-between gap-2">
          <span className="w-12 h-12 rounded-full bg-white shadow flex items-center justify-center">
            <GraduationCap className="w-6 h-6 text-slate-700" />
          </span>
          <span className="px-2.5 py-1 rounded-full bg-white text-[11px] font-bold text-slate-600 shadow-sm flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-400" /> SSB Pack FREE
          </span>
        </div>
        <h3 className="mt-3 text-base font-bold leading-snug">{s.title}</h3>
        <p className="mt-1 text-xs font-semibold">
          {s.tests.length} Total Tests · Exam {examDay(s.examDate)}
        </p>
      </div>

      <div className="px-4 pb-4 flex-1 flex flex-col">
        <p className="py-2.5 border-y border-slate-200 text-xs font-semibold text-cyan-600 flex items-center gap-2">
          <Languages className="w-4 h-4" /> {s.language}
        </p>
        <ul className="py-3 space-y-1.5 text-xs text-slate-600 list-disc pl-4">
          {papers.map((p) => (
            <li key={p}>
              {s.tests.filter((t) => t.paper === p).length} {p} Mock Tests
            </li>
          ))}
          {free > 0 && <li className="text-emerald-600 font-semibold">{free} free tests to try</li>}
          {!s.tests.length && <li>Tests are being added</li>}
          {more && s.tests.map((t) => <li key={t.id}>{t.title}</li>)}
        </ul>

        <div className="mt-auto rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1.5">
          <p className="flex justify-between gap-2">
            <span>Written test series (till exam)</span>
            <span className="font-black">₹{s.priceInr}</span>
          </p>
          <p className="flex justify-between gap-2">
            <span>SSB Arena SSB Pack ({s.ssbMonths} months)</span>
            <span className="whitespace-nowrap">
              <s className="text-slate-400 mr-1.5">₹{s.ssbValueInr}</s>
              <span className="font-black text-emerald-600">₹0 FREE</span>
            </span>
          </p>
        </div>

        {detail && (
          <div className="mt-3 flex gap-2">
            <Link href={`/exams/${s.id}`} className="flex-1 text-center py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-white text-sm font-bold">
              {s.owned ? 'Open Test Series' : 'View Test Series'}
            </Link>
            <button
              type="button"
              onClick={() => setMore(!more)}
              aria-expanded={more}
              aria-label={more ? 'Hide test list' : 'Show test list'}
              className="w-11 rounded-lg border border-cyan-500 text-cyan-600 font-bold"
            >
              {more ? '−' : '+'}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

export function useSeries() {
  const [series, setSeries] = useState<SeriesInfo[] | null>(null);
  const [error, setError] = useState('');
  const load = async () => {
    try {
      const res = await fetch('/api/exams', { cache: 'no-store' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setSeries(d.series);
      setError('');
    } catch (e: any) {
      setError(e.message || 'Could not load the test series.');
    }
  };
  useEffect(() => {
    load();
  }, []);
  return { series, error, reload: load };
}

export function ExamSection() {
  const { series, error, reload } = useSeries();
  const visible = (series || []).filter((s) => s.owned || seriesOpen(s));
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-black text-white">Exam Test Series</h2>
      {error && (
        <p className="text-xs text-red-300">
          {error} <button type="button" onClick={reload} className="underline font-bold">Retry</button>
        </p>
      )}
      {!series && !error && <p className="text-xs text-slate-400">Loading test series…</p>}
      {series && !visible.length && <p className="text-xs text-slate-400">New test series coming soon.</p>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visible.map((s) => (
          <SeriesCard key={s.id} s={s} />
        ))}
      </div>
    </section>
  );
}
