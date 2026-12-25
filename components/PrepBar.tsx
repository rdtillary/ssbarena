'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Target } from 'lucide-react';
import { SeriesInfo } from '@/lib/exams';
import { PAPERS, examOf, parseSetTitle } from '@/lib/chapters';
import type { PrepChapter, PrepView } from '@/lib/prep';

/** The filled bar itself, also used on the capsule card and the result page. `from` shows the part gained just now. */
export function PrepMeter({ percent, from, label = 'Preparation' }: { percent: number; from?: number; label?: string }) {
  const old = from === undefined ? percent : Math.min(from, percent);
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="flex h-3 rounded-full overflow-hidden bg-slate-800">
      <div className="h-full bg-amber-400" style={{ width: `${old}%` }} />
      <div className="h-full bg-emerald-400" style={{ width: `${percent - old}%` }} />
    </div>
  );
}

const LEVEL = {
  Strong: 'bg-emerald-500/15 text-emerald-400',
  Average: 'bg-amber-500/15 text-amber-300',
  Weak: 'bg-red-500/15 text-red-300',
};

export function PrepBar({ s }: { s: SeriesInfo }) {
  const [prep, setPrep] = useState<PrepView | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch(`/api/exams/prep?series=${encodeURIComponent(s.id)}`, { cache: 'no-store' })
      .then(async (r) => {
        if (r.status === 401) return; // signed out: nothing to show
        if (!r.ok) throw new Error();
        setPrep(await r.json());
      })
      .catch(() => setError(true));
  }, [s.id]);

  if (error) return <p className="text-xs text-slate-400">Your preparation bar could not load. Your answers are safe; refresh to try again.</p>;
  if (!prep) return null;

  // The next chapter set to open: a new one first, otherwise the first one again.
  const exam = examOf(s.id);
  const setFor = (code: string) => {
    const sets = s.tests
      .map((t) => ({ t, p: parseSetTitle(t.title, exam) }))
      .filter((x) => x.p?.chapter.code === code && (x.t.is_free || s.owned))
      .sort((a, b) => a.p!.set - b.p!.set);
    return (sets.find((x) => !x.t.attempt?.submitted) || sets[0])?.t.id;
  };

  const title = (c: PrepChapter) => (PAPERS[c.paper].bySubject && c.subject !== c.name ? `${c.subject}: ${c.name}` : c.name);
  const weak = prep.chapters.filter((c) => c.level === 'Weak').sort((a, b) => b.expected - a.expected);
  const strong = prep.chapters.filter((c) => c.level === 'Strong').sort((a, b) => b.expected - a.expected);
  const next = [...prep.chapters].sort((a, b) => b.max - b.marks - (a.max - a.marks)).slice(0, 3);
  const list = [...prep.chapters].sort((a, b) => b.max - a.max);

  const box = (label: string, value: React.ReactNode, tone = 'text-white') => (
    <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
      <p className={`text-lg font-black tabular-nums ${tone}`}>{value}</p>
      <p className="text-[10px] font-bold text-slate-400">{label}</p>
    </div>
  );
  const names = (head: string, tone: string, rows: PrepChapter[], empty: string) => (
    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
      <h3 className={`text-xs font-black ${tone}`}>{head}</h3>
      {rows.length ? (
        <ul className="mt-1 space-y-0.5 text-xs text-slate-300">
          {rows.slice(0, 4).map((c) => (
            <li key={c.code} className="flex justify-between gap-2"><span>{title(c)}</span><span className="font-bold tabular-nums">{c.accuracy}%</span></li>
          ))}
          {rows.length > 4 && <li className="text-slate-500">and {rows.length - 4} more below</li>}
        </ul>
      ) : (
        <p className="mt-1 text-[11px] text-slate-500">{empty}</p>
      )}
    </div>
  );

  return (
    <section aria-label="Your preparation" className="p-4 rounded-2xl bg-slate-900 border border-amber-500/40 space-y-4">
      <div className="space-y-2">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-sm font-black text-white flex items-center gap-1.5"><Target className="w-4 h-4 text-amber-400" /> Your preparation</h2>
          <p className="text-2xl font-black text-amber-400 tabular-nums leading-none">{prep.percent}%</p>
        </div>
        <PrepMeter percent={prep.percent} />
        <p className="text-xs text-slate-300">
          {prep.attempted
            ? <>About <b className="text-white">{prep.marks} of {prep.max} marks</b> secured so far (estimate).</>
            : 'Attempt any test here and your bar starts to rise.'}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {box('Questions attempted', prep.attempted)}
        {box('Right', prep.correct, 'text-emerald-400')}
        {box('Accuracy', prep.accuracy === null ? '–' : `${prep.accuracy}%`)}
      </div>

      {prep.papers.length > 1 && (
        <div className="space-y-2">
          {prep.papers.map((p) => (
            <div key={p.kind} className="space-y-1">
              <p className="flex justify-between text-[11px] font-bold text-slate-300"><span>{p.label}</span><span className="tabular-nums">{p.marks} / {p.max} marks</span></p>
              <PrepMeter percent={p.percent} label={`${p.label} preparation`} />
            </div>
          ))}
        </div>
      )}

      {prep.attempted > 0 && (
        <div className="grid sm:grid-cols-2 gap-2">
          {names('Strong chapters', 'text-emerald-400', strong, 'Get 70% right in a chapter to see it here.')}
          {names('Weak chapters', 'text-red-300', weak, 'No weak chapter found yet.')}
        </div>
      )}

      <div>
        <h3 className="text-xs font-black text-white">Most marks still to gain</h3>
        <ul className="mt-1.5 space-y-1.5">
          {next.map((c) => {
            const id = setFor(c.code);
            return (
              <li key={c.code} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-white">{title(c)}</span>
                  <span className="block text-[11px] text-slate-400">About {Math.round(c.expected)} questions per paper · up to {Math.round(c.max - c.marks)} marks</span>
                </span>
                {id && <Link href={`/exams/test/${id}`} className="shrink-0 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black">Practise</Link>}
              </li>
            );
          })}
        </ul>
      </div>

      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-black text-white flex items-center justify-center gap-1.5">
        {open ? 'Hide' : 'See'} every chapter <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul className="space-y-3">
          {list.map((c) => (
            <li key={c.code} className="space-y-1">
              <div className="flex items-start justify-between gap-2 text-xs">
                <span className="font-bold text-white">{title(c)}</span>
                {c.level && <span className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-black ${LEVEL[c.level]}`}>{c.level}</span>}
              </div>
              <PrepMeter percent={c.max ? Math.round((c.marks / c.max) * 100) : 0} label={`${title(c)} preparation`} />
              <p className="text-[11px] text-slate-400">
                {c.chance} chance · about {Math.round(c.expected)} per paper · {c.attempted} of {c.target} practised{c.accuracy !== null && ` · ${c.accuracy}% right`}
              </p>
            </li>
          ))}
        </ul>
      )}

      <p className="text-[11px] leading-relaxed text-slate-500">
        Chapters that get more questions in previous year papers raise the bar more. It rises when you practise many questions and get them right, and it never goes down. A question you get right only after seeing its answer counts half. This is an estimate, not a promise of marks.
      </p>
    </section>
  );
}
