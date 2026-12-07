import React from 'react';
import { SUBJECTS, PaperKind, Subject } from '@/lib/chapters';

export interface ChapterStats { bank: Record<string, number>; pyqAvg: Record<string, number>; papers: Record<PaperKind, number> }

const TONES: Record<string, string> = {
  Mathematics: '#fbbf24', English: '#fbbf24', Physics: '#38bdf8', Chemistry: '#34d399', Biology: '#a3e635',
  Geography: '#2dd4bf', History: '#fb923c', Polity: '#a78bfa', Economics: '#f472b6', 'Current Affairs': '#f87171',
};
const range = (min: number, max: number) => (min === max ? `${min}` : `${min}–${max}`);
const mid = (c: { min: number; max: number }) => (c.min + c.max) / 2;

/** Paper blueprint: expected weightage band per chapter against the real previous year average. */
export function WeightageChart({ paper, stats }: { paper: PaperKind; stats: ChapterStats | null }) {
  const subjects = SUBJECTS.filter((s) => s.paper === paper);
  const chapters = subjects.flatMap((s) => s.chapters);
  const papers = stats?.papers[paper] || 0;
  const avg = (code: string) => (papers ? stats!.pyqAvg[code] || 0 : null);
  const scale = Math.ceil(Math.max(...chapters.map((c) => Math.max(c.max, avg(c.code) || 0))) / 5) * 5;
  const pct = (n: number) => `${(n / scale) * 100}%`;
  const bank = chapters.reduce((a, c) => a + (stats?.bank[c.code] || 0), 0);

  // Composition ribbon: chapters for Maths, subjects for GAT (midpoint of each range).
  const parts = paper === 'maths'
    ? [...chapters].sort((a, b) => mid(b) - mid(a)).map((c, i) => ({ name: c.name, value: mid(c), color: '#fbbf24', opacity: 1 - i * 0.075 }))
    : subjects.map((s: Subject) => ({ name: s.name, value: mid(s), color: TONES[s.name], opacity: 1 }));
  const total = parts.reduce((a, p) => a + p.value, 0);

  return (
    <figure className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-[#111a2e] to-[#0a0f1d] shadow-2xl shadow-black/50">
      <div aria-hidden className="absolute -top-24 -right-16 w-72 h-72 rounded-full bg-amber-500/10 blur-3xl" />
      <figcaption className="relative p-5 sm:p-7 pb-4">
        <p className="text-[10px] font-black uppercase tracking-[0.28em] text-amber-400">Paper blueprint</p>
        <h2 className="mt-1.5 text-xl sm:text-2xl font-black tracking-tight text-white">
          {paper === 'maths' ? 'Mathematics weightage' : 'GAT weightage'}
        </h2>
        <div className="mt-4 grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[0.03]">
          {[
            [paper === 'maths' ? '120' : '150', 'Questions per paper'],
            [bank ? bank.toLocaleString('en-IN') : '—', 'In chapter bank'],
            [papers || '—', 'PYQ papers analysed'],
          ].map(([v, l]) => (
            <div key={l} className="px-3 py-3 text-center">
              <p className="text-xl sm:text-2xl font-black text-white tabular-nums">{v}</p>
              <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-slate-400">{l}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex h-3 gap-[2px] overflow-hidden rounded-full" role="img" aria-label="Share of the paper">
          {parts.map((p) => (
            <div key={p.name} title={`${p.name}: about ${Math.round((p.value / total) * 100)}%`} style={{ width: `${(p.value / total) * 100}%`, background: p.color, opacity: p.opacity }} />
          ))}
        </div>
        <ul className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400">
          {parts.slice(0, paper === 'maths' ? 4 : parts.length).map((p) => (
            <li key={p.name} className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm" style={{ background: p.color, opacity: p.opacity }} />
              {p.name} <b className="text-slate-200">{Math.round((p.value / total) * 100)}%</b>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-white/10 pt-4 text-[11px] text-slate-300">
          <span className="flex items-center gap-2"><span className="w-6 h-2.5 rounded-full bg-amber-400/30 ring-1 ring-amber-400/70" /> Expected range</span>
          <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-white ring-2 ring-slate-900" /> Previous year average</span>
        </div>
      </figcaption>

      <div className="relative px-5 sm:px-7 pb-5 space-y-5">
        {subjects.map((s) => (
          <section key={s.name}>
            {paper === 'gat' && (
              <h3 className="mb-1 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-white">
                <span className="w-1 h-3.5 rounded-full" style={{ background: TONES[s.name] }} />
                {s.name}
                <span className="ml-auto font-bold normal-case tracking-normal text-slate-400">{range(s.min, s.max)} Qs</span>
              </h3>
            )}
            <ul>
              {s.chapters.map((c) => {
                const a = avg(c.code);
                const tone = TONES[s.name];
                return (
                  <li key={c.code} className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[190px_minmax(0,1fr)_112px] items-center gap-x-4 gap-y-1.5 py-2.5 border-b border-white/[0.06] last:border-0">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-100 leading-tight">{c.name}</p>
                      <p className="text-[10px] text-slate-500">{stats?.bank[c.code] || 0} to practise</p>
                    </div>
                    <div className="order-3 col-span-2 sm:order-none sm:col-span-1 relative h-3">
                      <div className="absolute inset-x-0 top-1/2 h-px bg-white/10" />
                      {[0.25, 0.5, 0.75, 1].map((g) => <div key={g} className="absolute top-0 h-full w-px bg-white/[0.07]" style={{ left: `${g * 100}%` }} />)}
                      <div
                        className="absolute top-0 h-full rounded-full border"
                        style={{ left: pct(c.min), width: `max(12px, ${pct(c.max - c.min)})`, background: `${tone}40`, borderColor: `${tone}b3` }}
                      />
                      {a !== null && <span className="absolute top-1/2 w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-[#0a0f1d] shadow-[0_0_10px_rgba(255,255,255,0.55)]" style={{ left: pct(a) }} />}
                    </div>
                    <p className="text-right text-xs tabular-nums">
                      <span className="font-black" style={{ color: tone }}>{range(c.min, c.max)}</span>
                      <span className="ml-2 inline-block w-9 font-black text-white">{a === null ? '—' : a}</span>
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <div className="hidden sm:grid grid-cols-[190px_minmax(0,1fr)_112px] gap-x-4 text-[9px] text-slate-500 tabular-nums">
          <span />
          <div className="flex justify-between"><span>0</span><span>{scale / 2}</span><span>{scale} Qs</span></div>
          <span />
        </div>
        <p className="text-[10px] leading-relaxed text-slate-500">
          Expected ranges are approximate coaching estimates, not an official UPSC split.
          {papers ? ` Averages come from ${papers} previous year paper${papers === 1 ? '' : 's'} in this series.` : ' Previous year averages appear once those papers are sorted into chapters.'}
        </p>
      </div>
    </figure>
  );
}
