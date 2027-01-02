'use client';

// The capsule screen's colour tiles: preparation on top, then one tile per subject.
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BarChart3, ChevronDown, X } from 'lucide-react';
import { MockTestInfo, SeriesInfo, capsulePapers } from '@/lib/exams';
import { PAPERS, PaperKind, chapterLabel, examOf, getChapter, parseSetTitle, subjectsOf } from '@/lib/chapters';
import type { ChapterStats, PrepChapter, PrepView } from '@/lib/prep';
import { WeightageChart } from '@/components/WeightageChart';

/** The student's preparation for one capsule: undefined while loading, null if it could not load. */
export function usePrep(seriesId: string | undefined) {
  const [prep, setPrep] = useState<PrepView | null | undefined>(undefined);
  useEffect(() => {
    if (!seriesId) return;
    let live = true;
    fetch(`/api/exams/prep?series=${encodeURIComponent(seriesId)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((d) => live && setPrep(d));
    return () => { live = false; };
  }, [seriesId]);
  return prep;
}

const TONE: Record<string, string> = {
  Mathematics: '#fbbf24', 'Elementary Maths': '#fbbf24', 'Numerical Ability': '#fbbf24',
  English: '#fb7185', 'Verbal Ability': '#fb7185',
  Physics: '#38bdf8', 'General Awareness': '#38bdf8',
  Chemistry: '#34d399', Biology: '#a3e635', Geography: '#2dd4bf', History: '#fb923c',
  Polity: '#a78bfa', 'Reasoning & Military Aptitude': '#a78bfa',
  Economics: '#f472b6', 'Current Affairs': '#818cf8', 'Current Affairs & Defence': '#818cf8',
};
const tint = (hex: string): React.CSSProperties => ({
  background: `linear-gradient(155deg, ${hex}47, ${hex}17), #0f172a`,
  borderColor: `${hex}59`,
});

/** A progress ring that fills up when it appears. */
function Ring({ percent, color, track, size, width, children }: {
  percent: number; color: string; track: string; size: number; width: number; children?: React.ReactNode;
}) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setNow(Math.max(0, Math.min(100, percent))), 80);
    return () => clearTimeout(t);
  }, [percent]);
  const r = (size - width) / 2;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg aria-hidden="true" width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={width} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round"
          pathLength={100} strokeDasharray="100 100" strokeDashoffset={100 - now} opacity={now ? 1 : 0} className="prep-move"
        />
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}

const parsedSets = (s: SeriesInfo) => {
  const exam = examOf(s.id);
  return s.tests.flatMap((t) => {
    const p = parseSetTitle(t.title, exam);
    return p ? [{ t, code: p.chapter.code, set: p.set }] : [];
  }).sort((a, b) => a.set - b.set);
};

/** Preparation, questions attempted, accuracy, and what to do next. */
export function PrepTiles({ s, prep }: { s: SeriesInfo; prep: PrepView | null | undefined }) {
  if (prep === undefined) return <div role="status" className="h-[300px] rounded-3xl bg-slate-900 border border-slate-800 flex items-center justify-center text-xs text-slate-400">Reading your preparation…</div>;
  if (!prep) return <p className="text-xs text-slate-400">Your preparation could not load. Your answers are safe; refresh to try again.</p>;

  const sets = parsedSets(s).filter((x) => x.t.is_free || s.owned);
  const nextSet = (c: PrepChapter) => {
    const mine = sets.filter((x) => x.code === c.code);
    return mine.find((x) => !x.t.attempt?.submitted) || mine[0];
  };
  // The chapter with the most marks still to gain that this student can open.
  const top = [...prep.chapters].sort((a, b) => b.max - b.marks - (a.max - a.marks)).find(nextSet);
  const free = s.tests.find((t) => t.is_free);
  const next = top
    ? { id: nextSet(top)!.t.id, title: `Next: ${chapterLabel(getChapter(top.code)!)}`, note: `About ${Math.round(top.expected)} questions per paper, up to ${Math.round(top.max - top.marks)} marks to gain`, button: 'Practise' }
    : free ? { id: free.id, title: 'Start with a free test', note: 'Your preparation begins to rise with the first one', button: 'Start' } : null;

  const list = (level: 'Strong' | 'Weak') => prep.chapters.filter((c) => c.level === level).sort((a, b) => b.expected - a.expected);
  const level = (title: string, hex: string, rows: PrepChapter[], empty: string) => (
    <div className="p-4 rounded-3xl border" style={tint(hex)}>
      <h3 className="text-sm font-black text-white">{title}</h3>
      {rows.length ? (
        <ul className="mt-1.5 space-y-1 text-xs text-slate-200">
          {rows.slice(0, 3).map((c) => (
            <li key={c.code} className="flex justify-between gap-2"><span className="min-w-0">{c.name}</span><b>{c.accuracy}%</b></li>
          ))}
          {rows.length > 3 && <li className="text-slate-300">and {rows.length - 3} more</li>}
        </ul>
      ) : <p className="mt-1.5 text-xs text-slate-300">{empty}</p>}
    </div>
  );

  return (
    <section aria-label="Your preparation" className="grid grid-cols-2 gap-3">
      <div className="col-span-2 p-5 rounded-3xl bg-amber-500 text-slate-950 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold">Your preparation</h2>
          <p className="my-1 text-6xl font-black tracking-tight leading-none">{prep.percent}%</p>
          <p className="text-sm font-bold">About {prep.marks} of {prep.max} marks secured</p>
        </div>
        <Ring percent={prep.percent} color="#0f172a" track="rgba(15,23,42,0.18)" size={104} width={15}>
          <BarChart3 aria-hidden="true" className="w-8 h-8" />
        </Ring>
      </div>

      <div className="p-4 rounded-3xl border" style={tint('#38bdf8')}>
        <p className="text-4xl font-black text-white leading-none">{prep.attempted}</p>
        <p className="mt-1.5 text-xs font-bold text-slate-200">questions attempted</p>
      </div>
      <div className="p-4 rounded-3xl border" style={tint('#34d399')}>
        <p className="text-4xl font-black text-white leading-none">{prep.accuracy === null ? '–' : `${prep.accuracy}%`}</p>
        <p className="mt-1.5 text-xs font-bold text-slate-200">{prep.accuracy === null ? 'accuracy' : `right (${prep.correct} answers)`}</p>
      </div>

      {next && (
        <div className="col-span-2 p-4 rounded-3xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-black text-white">{next.title}</h3>
            <p className="mt-0.5 text-xs text-slate-400">{next.note}</p>
          </div>
          <Link href={`/exams/test/${next.id}?capsule=${s.id}`} className="shrink-0 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black">{next.button}</Link>
        </div>
      )}

      {prep.attempted > 0 && (
        <>
          {level('Strong chapters', '#34d399', list('Strong'), 'Get 70% right in a chapter to see it here.')}
          {level('Weak chapters', '#f87171', list('Weak'), 'No weak chapter found yet.')}
        </>
      )}
      <p className="col-span-2 text-[11px] leading-relaxed text-slate-500">
        An estimate from previous year papers. It rises when you practise many questions and get them right, and it never goes down. Right only after seeing the answer counts half.
      </p>
    </section>
  );
}

/** One colour tile per subject. A tile opens into its chapters, a chapter into its practice sets. */
export function SubjectTiles({ s, prep, row }: { s: SeriesInfo; prep: PrepView | null | undefined; row: (t: MockTestInfo) => React.ReactNode }) {
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const sets = parsedSets(s);
  const subjects = capsulePapers(s.id).flatMap(subjectsOf);

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 grid-flow-dense gap-3">
      {subjects.map((sub) => {
        const key = `${sub.paper}:${sub.name}`;
        const hex = TONE[sub.name] || '#94a3b8';
        const mine = sub.chapters.map((c) => ({ c, p: prep?.chapters.find((x) => x.code === c.code) }));
        const max = mine.reduce((a, x) => a + (x.p?.max || 0), 0);
        const percent = max ? Math.round((mine.reduce((a, x) => a + (x.p?.marks || 0), 0) / max) * 100) : 0;
        const count = `${sub.chapters.length} chapter${sub.chapters.length === 1 ? '' : 's'}`;

        if (subject !== key)
          return (
            <button
              key={key}
              type="button"
              aria-expanded={false}
              onClick={() => { setSubject(key); setChapter(sub.chapters.length === 1 ? sub.chapters[0].code : ''); }}
              className="p-4 rounded-3xl border text-left flex flex-col hover:brightness-125 transition"
              style={tint(hex)}
            >
              <span className="text-[15px] font-black text-white leading-tight">{sub.name}</span>
              <span className="mt-0.5 text-xs font-semibold text-slate-200">{count}</span>
              <span className="mt-auto pt-3 self-center">
                <Ring percent={percent} color={hex} track="rgba(255,255,255,0.12)" size={92} width={13}>
                  <span className="text-lg font-black text-white">{prep ? `${percent}%` : '–'}</span>
                </Ring>
              </span>
            </button>
          );

        return (
          <div key={key} className="col-span-full p-4 rounded-3xl border" style={tint(hex)}>
            <button type="button" aria-expanded onClick={() => setSubject('')} className="w-full flex items-center gap-3 text-left">
              <Ring percent={percent} color={hex} track="rgba(255,255,255,0.12)" size={56} width={8}><span className="text-xs font-black text-white">{prep ? `${percent}%` : '–'}</span></Ring>
              <span className="flex-1 min-w-0">
                <span className="block text-lg font-black text-white leading-tight">{sub.name}</span>
                <span className="block text-xs font-semibold text-slate-200">{count}</span>
              </span>
              <X aria-label="Close" className="w-5 h-5 text-slate-200" />
            </button>
            <ul className="mt-3 divide-y divide-white/10">
              {mine.map(({ c, p }) => {
                const tests = sets.filter((x) => x.code === c.code);
                const open = chapter === c.code;
                const done = p?.max ? Math.round((p.marks / p.max) * 100) : 0;
                return (
                  <li key={c.code} className="py-3">
                    <button type="button" aria-expanded={open} onClick={() => setChapter(open ? '' : c.code)} className="w-full text-left">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white">{c.name}</span>
                        <span className="flex items-center gap-2 text-sm font-black text-white">{prep ? `${done}%` : '–'}<ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} /></span>
                      </span>
                      <span aria-hidden="true" className="mt-1.5 block h-2 rounded-full bg-white/10 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${done}%`, background: hex }} /></span>
                      <span className="mt-1.5 block text-xs text-slate-300">
                        {p ? `About ${Math.round(p.expected)} per paper · ${p.attempted} of ${p.target} practised${p.accuracy === null ? '' : ` · ${p.accuracy}% right`}` : `${tests.length} practice set${tests.length === 1 ? '' : 's'}`}
                      </span>
                    </button>
                    {open && (
                      <div className="mt-3 space-y-2">
                        {tests.length ? tests.map((x) => row(x.t)) : <p className="text-xs text-slate-300">Practice sets for this chapter are coming soon.</p>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** Chapter weightage stays closed until its tile is tapped. */
export function WeightageTile({ seriesId }: { seriesId: string }) {
  const kinds = capsulePapers(seriesId);
  const [open, setOpen] = useState(false);
  const [paper, setPaper] = useState<PaperKind>(kinds[0]);
  const [stats, setStats] = useState<ChapterStats | null>(null);

  useEffect(() => {
    if (!open || stats) return;
    fetch(`/api/exams/chapters?series=${encodeURIComponent(seriesId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setStats)
      .catch(() => {});
  }, [open, stats, seriesId]);

  return (
    <div className="space-y-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="w-full p-4 rounded-3xl bg-slate-900 border border-amber-500/50 flex items-center gap-3 text-left">
        <BarChart3 className="w-6 h-6 shrink-0 text-amber-400" />
        <span className="flex-1">
          <span className="block text-sm font-black text-white">Chapter-wise weightage</span>
          <span className="block text-xs text-slate-400">See which chapters give more marks</span>
        </span>
        <ChevronDown className={`w-5 h-5 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && kinds.length > 1 && (
        <div role="tablist" className="flex gap-2">
          {kinds.map((k) => (
            <button key={k} type="button" role="tab" aria-selected={paper === k} onClick={() => setPaper(k)} className={`flex-1 py-2.5 px-1 rounded-xl border text-xs font-black ${paper === k ? 'border-amber-400 bg-amber-500/15 text-amber-300' : 'border-slate-800 bg-slate-900 text-slate-300'}`}>
              {PAPERS[k].label}
            </button>
          ))}
        </div>
      )}
      {open && <WeightageChart paper={paper} stats={stats} />}
    </div>
  );
}
