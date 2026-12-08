import React from 'react';
import { PAPERS, PaperKind, Chapter, subjectsOf } from '@/lib/chapters';

export interface ChapterStats { bank: Record<string, number>; pyqAvg: Record<string, number>; papers: Record<PaperKind, number> }

const TONES: Record<string, string> = {
  Mathematics: '#fbbf24', English: '#fbbf24', Physics: '#38bdf8', Chemistry: '#34d399', Biology: '#a3e635',
  Geography: '#2dd4bf', History: '#fb923c', Polity: '#a78bfa', Economics: '#f472b6', 'Current Affairs': '#f87171',
  'Current Affairs & Defence': '#f87171', 'Elementary Maths': '#fbbf24',
};
const range = (min: number, max: number) => (min === max ? `${min}` : `${min}–${max}`);
const mid = (c: { min: number; max: number }) => (c.min + c.max) / 2;
const round = (n: number) => Math.round(n * 10) / 10;

interface Point { name: string; expected: number; avg: number | null }

/** Spider graph: expected questions (amber) against the previous year average (white). */
function Spider({ points }: { points: Point[] }) {
  const R = 90;
  const top = Math.ceil(Math.max(...points.map((p) => Math.max(p.expected, p.avg || 0))) / 5) * 5;
  const at = (i: number, r: number) => {
    const t = (i / points.length) * 2 * Math.PI - Math.PI / 2;
    return [Math.cos(t) * r, Math.sin(t) * r];
  };
  const shape = (values: number[]) => values.map((v, i) => at(i, (v / top) * R).map((n) => n.toFixed(1)).join(',')).join(' ');
  const hasAvg = points.every((p) => p.avg !== null);
  return (
    <svg viewBox="-170 -125 340 250" className="w-full max-w-lg mx-auto" role="img" aria-label="Spider graph of chapter weightage. The same numbers are listed below.">
      {[0.25, 0.5, 0.75, 1].map((g) => <polygon key={g} points={shape(points.map(() => top * g))} fill="none" stroke="#ffffff1f" />)}
      {points.map((p, i) => {
        const [x, y] = at(i, R);
        const [lx, ly] = at(i, R + 10);
        const anchor = Math.abs(lx) < 10 ? 'middle' : lx > 0 ? 'start' : 'end';
        // Long names go on two lines so they fit on a phone.
        const words = p.name.split(' ');
        const lines = p.name.length > 12 && words.length > 1 ? [words[0], words.slice(1).join(' ')] : [p.name];
        return (
          <g key={p.name}>
            <line x1={0} y1={0} x2={x} y2={y} stroke="#ffffff1f" />
            <text textAnchor={anchor} fontSize="9.5" fontWeight="700" fill="#e2e8f0">
              {lines.map((l, j) => <tspan key={l} x={lx} y={ly + 3 + (j - (lines.length - 1) / 2) * 11}>{l}</tspan>)}
            </text>
          </g>
        );
      })}
      <polygon points={shape(points.map((p) => p.expected))} fill="#fbbf2433" stroke="#fbbf24" strokeWidth="2" />
      {hasAvg && <polygon points={shape(points.map((p) => p.avg!))} fill="none" stroke="#ffffff" strokeWidth="2" />}
      {[0.5, 1].map((g) => <text key={g} x={3} y={-R * g + 9} fontSize="8" fill="#94a3b8">{top * g}</text>)}
    </svg>
  );
}

/** Chapter weightage: a spider graph, then one bar per chapter, biggest first. */
export function WeightageChart({ paper, stats }: { paper: PaperKind; stats: ChapterStats | null }) {
  const subjects = subjectsOf(paper);
  const meta = PAPERS[paper];
  const chapters = subjects.flatMap((s) => s.chapters);
  const papers = stats?.papers?.[paper] || 0;
  const avg = (code: string) => (papers ? stats!.pyqAvg[code] || 0 : null);
  // Real previous year numbers when we have them, otherwise the middle of the expected range.
  const value = (c: Chapter) => avg(c.code) ?? mid(c);
  const scale = Math.max(...chapters.map(value));

  // Single-subject papers have one point per chapter; GAT and GK have too many chapters, so one point per subject.
  const points: Point[] = !meta.bySubject
    ? chapters.map((c) => ({ name: c.name.replace('Matrices & Determinants', 'Matrices & Det.'), expected: mid(c), avg: avg(c.code) }))
    : subjects.map((s) => ({ name: s.name, expected: mid(s), avg: papers ? round(s.chapters.reduce((a, c) => a + avg(c.code)!, 0)) : null }));

  return (
    <figure className="rounded-2xl border border-white/10 bg-gradient-to-b from-[#111a2e] to-[#0a0f1d] p-4 sm:p-6">
      <figcaption>
        <h2 className="text-lg sm:text-xl font-black text-white">{meta.label} chapter weightage</h2>
        <p className="mt-1 text-xs text-slate-400">
          Paper has {meta.questions} questions. {papers ? `Based on ${papers} previous year paper${papers === 1 ? '' : 's'}.` : 'Showing expected numbers for now.'}
        </p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-300">
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-amber-400" /> Expected</span>
          {papers > 0 && <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-white" /> Previous year average</span>}
        </div>
      </figcaption>

      <div className="mt-2"><Spider points={points} /></div>

      <h3 className="mt-4 text-sm font-black text-white">Study the top chapters first</h3>
      {subjects.map((s) => (
        <section key={s.name} className="mt-3">
          {meta.bySubject && (
            <h4 className="mb-1 flex justify-between text-[11px] font-black uppercase tracking-wider" style={{ color: TONES[s.name] }}>
              <span>{s.name}</span><span className="text-slate-400">{range(s.min, s.max)} Qs</span>
            </h4>
          )}
          <ol>
            {[...s.chapters].sort((a, b) => value(b) - value(a)).map((c) => (
              <li key={c.code} className="py-2 border-b border-white/[0.06] last:border-0">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs font-bold text-slate-100">{c.name}</span>
                  <span className="shrink-0 text-sm font-black text-white tabular-nums">{avg(c.code) ?? range(c.min, c.max)} <span className="text-[10px] font-semibold text-slate-400">Qs</span></span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-white/[0.07]">
                  <div className="h-full rounded-full" style={{ width: `${(value(c) / scale) * 100}%`, background: TONES[s.name] }} />
                </div>
                <p className="mt-1 text-[10px] text-slate-500">
                  {papers > 0 && `Expected ${range(c.min, c.max)} · `}{stats?.bank[c.code] || 0} to practise
                </p>
              </li>
            ))}
          </ol>
        </section>
      ))}
      <p className="mt-3 text-[10px] leading-relaxed text-slate-500">Expected numbers are approximate coaching estimates, not an official UPSC split.</p>
    </figure>
  );
}
