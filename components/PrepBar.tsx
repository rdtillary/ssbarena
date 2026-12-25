'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { SeriesInfo } from '@/lib/exams';
import { PAPERS, examOf, parseSetTitle } from '@/lib/chapters';
import { ChapterColumn, PrepGauge } from '@/components/PrepGauge';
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
  const [prep, setPrep] = useState<(PrepView & { signedOut?: boolean }) | null>(null);
  const [picked, setPicked] = useState('');
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch(`/api/exams/prep?series=${encodeURIComponent(s.id)}`, { cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        setPrep(await r.json());
      })
      .catch(() => setError(true));
  }, [s.id]);

  if (error) return <p className="text-xs text-slate-400">Your preparation bar could not load. Your answers are safe; refresh to try again.</p>;
  // Keeps the dial's space while it loads, so the page does not jump.
  if (!prep) return <div role="status" className="h-[480px] rounded-3xl bg-slate-900 border border-slate-800 flex items-center justify-center text-xs text-slate-400">Reading your preparation…</div>;

  // The next chapter set to open: a new one first, otherwise the first one again.
  const exam = examOf(s.id);
  const setFor = (code: string) => {
    const sets = s.tests
      .map((t) => ({ t, p: parseSetTitle(t.title, exam) }))
      .filter((x) => x.p?.chapter.code === code && (x.t.is_free || s.owned))
      .sort((a, b) => a.p!.set - b.p!.set);
    return (sets.find((x) => !x.t.attempt?.submitted) || sets[0])?.t.id;
  };

  const free = s.tests.find((t) => t.is_free);
  const title = (c: PrepChapter) => (PAPERS[c.paper].bySubject && c.subject !== c.name ? `${c.subject}: ${c.name}` : c.name);
  const weak = prep.chapters.filter((c) => c.level === 'Weak').sort((a, b) => b.expected - a.expected);
  const strong = prep.chapters.filter((c) => c.level === 'Strong').sort((a, b) => b.expected - a.expected);
  const top = [...prep.chapters].sort((a, b) => b.max - b.marks - (a.max - a.marks))[0];
  const list = [...prep.chapters].sort((a, b) => b.max - a.max);

  const readout = (label: string, value: React.ReactNode) => (
    <div className="px-1 py-2.5 text-center">
      <p className="text-lg font-black tabular-nums text-white leading-none">{value}</p>
      <p className="mt-1 text-[10px] font-bold leading-tight text-slate-400">{label}</p>
    </div>
  );
  const fill = (c: PrepChapter) => (c.max ? Math.round((c.marks / c.max) * 100) : 0);
  const shown = prep.chapters.find((c) => c.code === picked) || top;
  const shownSet = setFor(shown.code);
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
    <section aria-label="Your preparation" className="p-4 sm:p-5 rounded-3xl bg-slate-900 border border-amber-500/40 space-y-5">
      <div className="text-center">
        <h2 className="text-lg font-black text-white">Your {s.short} preparation</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          {prep.signedOut || !prep.attempted ? 'Take a test and watch the needle move.' : 'Estimated marks you have secured so far.'}
        </p>
      </div>

      <PrepGauge percent={prep.percent} marks={prep.marks} max={prep.max} />

      {!prep.attempted && free && (
        <Link href={`/exams/test/${free.id}`} className="block w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-center text-slate-950 text-sm font-black">
          Start with a free test
        </Link>
      )}

      <div className="grid grid-cols-4 divide-x divide-white/10 rounded-2xl bg-slate-950 border border-slate-800">
        {readout('Questions attempted', prep.attempted)}
        {readout('Right answers', prep.correct)}
        {readout('Accuracy', prep.accuracy === null ? '–' : `${prep.accuracy}%`)}
        {readout('Chapters started', `${prep.chapters.filter((c) => c.attempted).length}/${prep.chapters.length}`)}
      </div>

      {/* Every chapter has its own meter. Tap one to read it. */}
      <div className="space-y-3">
        {prep.papers.map((p) => (
          <div key={p.kind} className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
            <p className="flex justify-between gap-2 text-xs font-black text-white">
              <span>{p.label}</span><span className="tabular-nums">{p.marks} <span className="text-slate-400">/ {p.max} marks</span></span>
            </p>
            <div className="mt-2.5 grid grid-flow-col auto-cols-fr">
              {prep.chapters.filter((c) => c.paper === p.kind).map((c) => (
                <button
                  key={c.code}
                  type="button"
                  aria-pressed={shown.code === c.code}
                  aria-label={`${title(c)}: ${fill(c)}% prepared`}
                  title={`${title(c)}: ${fill(c)}%`}
                  onClick={() => setPicked(c.code)}
                  className={`min-w-0 px-[1.5px] sm:px-0.5 pt-1.5 pb-1.5 rounded-md ${shown.code === c.code ? 'bg-white/15' : 'hover:bg-white/5'}`}
                >
                  <ChapterColumn percent={fill(c)} tried={c.attempted > 0} />
                </button>
              ))}
            </div>
          </div>
        ))}
        <div aria-live="polite" className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-950 border border-amber-500/40">
          <span className="min-w-0">
            <span className="block text-sm font-black text-white">{title(shown)} · {fill(shown)}%</span>
            <span className="block text-[11px] text-slate-400">
              {shown.chance} chance: about {Math.round(shown.expected)} questions per paper. {shown.attempted} of {shown.target} practised{shown.accuracy !== null && `, ${shown.accuracy}% right`}.
            </span>
          </span>
          {shownSet && <Link href={`/exams/test/${shownSet}`} className="shrink-0 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black">Practise</Link>}
        </div>
        <p className="text-center text-[11px] text-slate-500">Each column is one chapter. Tap a column to read it.</p>
      </div>

      {prep.attempted > 0 && (
        <div className="grid sm:grid-cols-2 gap-2">
          {names('Strong chapters', 'text-emerald-400', strong, 'Get 70% right in a chapter to see it here.')}
          {names('Weak chapters', 'text-red-300', weak, 'No weak chapter found yet.')}
        </div>
      )}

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
        {open
          ? 'Chapters that get more questions in previous year papers raise the needle more. It rises when you practise many questions and get them right, and it never goes down. A question you get right only after seeing its answer counts half. This is an estimate, not a promise of marks.'
          : 'An estimate based on previous year papers. It never goes down.'}
      </p>
    </section>
  );
}
