'use client';

import React, { useEffect, useState } from 'react';
import { BarChart3, ChevronDown } from 'lucide-react';
import { PAPERS, PaperKind, examOf, papersOf, parseSetTitle, subjectsOf } from '@/lib/chapters';
import { MockTestInfo } from '@/lib/exams';
import { ChapterStats, WeightageChart } from '@/components/WeightageChart';

export function ChapterTests({ seriesId, tests, row }: { seriesId: string; tests: MockTestInfo[]; row: (t: MockTestInfo) => React.ReactNode }) {
  const exam = examOf(seriesId);
  const kinds = papersOf(exam);
  const [paper, setPaper] = useState<PaperKind>(kinds[0]);
  const [stats, setStats] = useState<ChapterStats | null>(null);
  const [open, setOpen] = useState('');
  const [weightage, setWeightage] = useState(false);

  useEffect(() => {
    if (!weightage || stats) return;
    fetch(`/api/exams/chapters?series=${encodeURIComponent(seriesId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setStats)
      .catch(() => {});
  }, [seriesId, weightage, stats]);

  const sets = tests.map((t) => ({ t, p: parseSetTitle(t.title, exam) })).filter((x) => x.p);

  return (
    <div className="space-y-3">
      <div role="tablist" className={`grid gap-2 ${kinds.length === 3 ? 'grid-cols-3' : kinds.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
        {kinds.map((key) => [key, `${PAPERS[key].label} Chapter-wise`] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={paper === key}
            onClick={() => { setPaper(key); setOpen(''); }}
            className={`py-2.5 px-2 rounded-xl border text-xs font-black ${paper === key ? 'border-amber-400 bg-amber-500/15 text-amber-300' : 'border-slate-800 bg-slate-900 text-slate-300'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <button
        type="button"
        aria-expanded={weightage}
        onClick={() => setWeightage(!weightage)}
        className="w-full p-4 rounded-xl bg-slate-900 border border-amber-500/50 flex items-center justify-between gap-3 text-left"
      >
        <span className="flex items-center gap-3">
          <BarChart3 className="w-5 h-5 shrink-0 text-amber-400" />
          <span>
            <span className="block text-sm font-black text-white">Chapter-wise weightage</span>
            <span className="block text-[11px] text-slate-400">How many questions each chapter gets in the paper</span>
          </span>
        </span>
        <ChevronDown className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${weightage ? 'rotate-180' : ''}`} />
      </button>
      {weightage && <WeightageChart paper={paper} stats={stats} />}

      <h2 className="pt-2 text-sm font-black text-white">Practise by chapter</h2>
      {!sets.some((x) => x.p!.chapter.paper === paper) && (
        <p className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400">Coming soon.</p>
      )}
      {subjectsOf(paper).flatMap((s) => s.chapters).map((c) => {
        const mine = sets.filter((x) => x.p!.chapter.code === c.code).sort((a, b) => a.p!.set - b.p!.set);
        if (!mine.length) return null;
        const questions = mine.reduce((a, x) => a + x.t.question_count, 0);
        const done = mine.filter((x) => x.t.attempt?.submitted).length;
        return (
          <div key={c.code} className="rounded-xl bg-slate-900 border border-slate-800">
            <button type="button" aria-expanded={open === c.code} onClick={() => setOpen(open === c.code ? '' : c.code)} className="w-full p-4 flex items-center justify-between gap-3 text-left">
              <span>
                {PAPERS[paper].bySubject && <span className="block text-[10px] font-black uppercase tracking-wider text-slate-500">{c.subject}</span>}
                <span className="block text-sm font-bold text-white">{c.name}</span>
                <span className="block text-[11px] text-slate-400">{questions} questions · {mine.length} set{mine.length === 1 ? '' : 's'}{done ? ` · ${done} done` : ''}</span>
              </span>
              <ChevronDown className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${open === c.code ? 'rotate-180' : ''}`} />
            </button>
            {open === c.code && <div className="px-2 pb-2 space-y-2">{mine.map((x) => row(x.t))}</div>}
          </div>
        );
      })}
    </div>
  );
}
