'use client';

import React from 'react';
import { SeriesCard, useSeries } from '@/components/ExamCards';
import { seriesOpen } from '@/lib/exams';
import { ExamKind, examOf } from '@/lib/chapters';

/** One exam's capsules only, the nearest exam first. Used by the pages reels link to. */
export function ExamCapsules({ exam }: { exam: ExamKind }) {
  const { series, error, reload } = useSeries();
  const mine = (series || [])
    .filter((s) => examOf(s.id) === exam && (s.owned || seriesOpen(s)))
    .sort((a, b) => a.examDate.localeCompare(b.examDate));

  if (error)
    return (
      <p className="text-center text-xs text-red-300">
        {error} <button type="button" onClick={reload} className="underline font-bold">Retry</button>
      </p>
    );
  if (!series) return <p role="status" className="text-center text-xs text-slate-400">Loading capsules…</p>;
  if (!mine.length) return <p className="text-center text-xs text-slate-400">New capsules coming soon.</p>;

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {mine.map((s) => (
        <SeriesCard key={s.id} s={s} openOnly />
      ))}
    </div>
  );
}
