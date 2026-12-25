'use client';

import React from 'react';
import { SeriesCard, useSeries } from '@/components/ExamCards';
import { seriesOpen } from '@/lib/exams';

/** The NDA capsules only, the nearest exam first. */
export function NdaCapsules() {
  const { series, error, reload } = useSeries();
  const nda = (series || [])
    .filter((s) => s.id.startsWith('nda-') && (s.owned || seriesOpen(s)))
    .sort((a, b) => a.examDate.localeCompare(b.examDate));

  if (error)
    return (
      <p className="text-center text-xs text-red-300">
        {error} <button type="button" onClick={reload} className="underline font-bold">Retry</button>
      </p>
    );
  if (!series) return <p role="status" className="text-center text-xs text-slate-400">Loading capsules…</p>;
  if (!nda.length) return <p className="text-center text-xs text-slate-400">New capsules coming soon.</p>;

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {nda.map((s) => (
        <SeriesCard key={s.id} s={s} onBought={reload} />
      ))}
    </div>
  );
}
