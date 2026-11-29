'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { TestShell, ProLocked, Trend, card, primary } from '@/components/TestShell';
import { ProUpsellMarker } from '@/components/ProUpsellPopup';
import { getCsssTest, buildQuestions, sampleQuestions, analyseCsss, DOMAINS, Figure, Question, Response } from '@/lib/csss';
import { saveAttempt, HistoryEntry } from '@/lib/test-history';
import { usePro } from '@/lib/use-pro';

function Fig({ f, big }: { f: Figure; big?: boolean }) {
  const px = big ? 128 : 88;
  const n = f.kind === 'cells' ? f.size : 4;
  const folded = f.kind === 'paper' && f.folds;
  const w = folded && f.folds!.includes('V') ? 2 : n;
  const h = folded && f.folds!.includes('H') ? 2 : n;
  const squares = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * n + x;
      squares.push(
        <g key={i}>
          <rect x={x * 10} y={y * 10} width={10} height={10} stroke="#64748b" strokeWidth={0.4}
            fill={f.kind === 'cells' ? (f.cells.includes(i) ? '#f59e0b' : '#0f172a') : '#e2e8f0'} />
          {f.kind === 'paper' && f.holes.includes(i) && <circle cx={x * 10 + 5} cy={y * 10 + 5} r={3} fill="#0f172a" />}
        </g>
      );
    }
  return (
    <svg width={px} height={px} viewBox={`-1 -1 ${n * 10 + 2} ${n * 10 + 2}`} aria-hidden>
      {folded && <rect width={40} height={40} fill="none" stroke="#475569" strokeDasharray="2" strokeWidth={0.6} />}
      {squares}
    </svg>
  );
}

function Stem({ q }: { q: Question }) {
  return (
    <div className="space-y-3">
      <p className="text-base font-bold text-white leading-relaxed">{q.prompt}</p>
      {q.figure && <div className="flex justify-center"><Fig f={q.figure} big /></div>}
      {q.grid && (
        <div className="font-mono text-2xl text-white text-center tracking-[0.35em] leading-relaxed break-all">
          {q.grid.map((row, i) => <div key={i}>{row}</div>)}
        </div>
      )}
    </div>
  );
}

// One question: optional memorise screen, then the timed answer screen.
function Runner({ q, onDone, onTick }: { q: Question; onDone: (chosen: number | null, seconds: number) => void; onTick: (s: number) => void }) {
  const limit = DOMAINS.find((d) => d.id === q.domain)!.seconds;
  const [showing, setShowing] = useState(Boolean(q.memorise));
  const [cursor, setCursor] = useState(0);
  const cursorRef = useRef(0);
  const start = useRef(0);
  const done = useRef(false);

  const finish = (chosen: number | null) => {
    if (done.current) return;
    done.current = true;
    onDone(chosen, Math.min(limit, (Date.now() - start.current) / 1000));
  };
  const move = () => {
    cursorRef.current = (cursorRef.current + 1) % q.options.length;
    setCursor(cursorRef.current);
  };

  useEffect(() => {
    if (!showing) return;
    onTick(q.memorise!.seconds);
    const t = setTimeout(() => setShowing(false), q.memorise!.seconds * 1000);
    return () => clearTimeout(t);
  }, [showing]);

  useEffect(() => {
    if (showing) return;
    start.current = Date.now();
    onTick(limit);
    const t = setInterval(() => {
      const left = Math.ceil(limit - (Date.now() - start.current) / 1000);
      onTick(Math.max(0, left));
      if (left <= 0) finish(null);
    }, 250);
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.key === 'ArrowRight') move();
      else finish(cursorRef.current);
    };
    window.addEventListener('keydown', key);
    return () => {
      clearInterval(t);
      window.removeEventListener('keydown', key);
    };
  }, [showing]);

  if (showing) {
    return (
      <div className={`${card} text-center py-12 space-y-4`}>
        <p className="text-xs font-bold text-amber-400 uppercase">Memorise</p>
        <p className="font-mono text-3xl font-black text-white">{q.memorise!.text}</p>
      </div>
    );
  }

  return (
    <div className={`${card} space-y-4`}>
      <Stem q={q} />
      <div className={`grid gap-2.5 ${typeof q.options[0] === 'string' ? 'sm:grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
        {q.options.map((o, i) => (
          <button
            key={i}
            type="button"
            onClick={() => { cursorRef.current = i; setCursor(i); }}
            aria-pressed={cursor === i}
            className={`p-3 rounded-xl border text-sm font-medium flex justify-center ${cursor === i ? 'bg-amber-500/15 border-amber-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-300'}`}
          >
            {typeof o === 'string' ? o : <Fig f={o} />}
          </button>
        ))}
      </div>
      <div className="flex justify-between gap-3">
        <button type="button" onClick={(e) => { e.currentTarget.blur(); finish(cursorRef.current); }} className={primary}>← Lock answer</button>
        <button type="button" onClick={(e) => { e.currentTarget.blur(); move(); }} className="px-5 py-3 rounded-xl bg-slate-800 text-white text-sm font-bold">Next option →</button>
      </div>
    </div>
  );
}

export default function CsssTestPage() {
  const id = String(useParams().id || '');
  const test = getCsssTest(id);
  const { supabase, ready, isPro } = usePro();
  const questions = useMemo(() => (test ? buildQuestions(test) : []), [id]);
  const samples = useMemo(() => (test ? sampleQuestions(test.sections.map((s) => s.domain)) : []), [id]);

  const [phase, setPhase] = useState<'intro' | 'sample' | 'ready' | 'run' | 'done'>('intro');
  const [idx, setIdx] = useState(0);
  const [responses, setResponses] = useState<Response[]>([]);
  const [left, setLeft] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [note, setNote] = useState('');

  useEffect(() => { window.scrollTo({ top: 0 }); }, [phase, idx]);

  if (!ready) return <TestShell title="CSSS" back="/csss"><p className="text-sm text-slate-400">Loading…</p></TestShell>;
  if (!test) return <TestShell title="CSSS" back="/csss"><p className="text-sm text-slate-400">This test could not be found.</p></TestShell>;
  if (!test.is_free && !isPro) return <ProLocked title={test.title} back="/csss" />;

  const answer = async (chosen: number | null, seconds: number) => {
    if (phase === 'sample') {
      if (idx + 1 < samples.length) setIdx(idx + 1);
      else { setIdx(0); setPhase('ready'); }
      return;
    }
    const q = questions[idx];
    const next = [...responses, { domain: q.domain, chosen, correct: chosen === q.answer, seconds }];
    setResponses(next);
    if (idx + 1 < questions.length) return setIdx(idx + 1);
    setPhase('done');
    const a = analyseCsss(next);
    const res = await saveAttempt(
      supabase, 'CSSS',
      { testId: test.id, title: test.title, score: a.accuracy, date: new Date().toISOString() },
      { scenario_id: Number(test.id.split('-')[1]), total_score: a.correct, max_score: a.total, payload: { testId: test.id, responses: next } }
    );
    setHistory(res.history);
    setNote(res.saved ? 'Saved to your Vault.' : 'Saved on this device only.');
  };

  const running = phase === 'run';
  const list = phase === 'sample' ? samples : questions;

  if (phase === 'intro' || phase === 'ready') {
    return (
      <TestShell title={test.title} back="/csss">
        <div className={`${card} space-y-3`}>
          <h1 className="text-xl font-black text-white">{phase === 'intro' ? test.title : 'Practice over. Ready?'}</h1>
          <ul className="text-sm text-slate-300 list-disc pl-5 space-y-1">
            <li>{questions.length} questions, each with its own time limit.</li>
            <li><b>→</b> moves between options, <b>←</b> locks the answer.</li>
            <li>You cannot go back to a question.</li>
            <li>If time runs out, the question is counted as missed.</li>
          </ul>
          <div className="flex flex-wrap gap-3">
            {phase === 'intro' && (
              <button type="button" className={primary} onClick={() => { setIdx(0); setPhase('sample'); }}>Try sample questions</button>
            )}
            <button type="button" className="px-5 py-3 rounded-xl bg-slate-800 text-white text-sm font-bold"
              onClick={(e) => { e.currentTarget.blur(); setIdx(0); setResponses([]); setPhase('run'); }}>
              Start the test
            </button>
          </div>
        </div>
      </TestShell>
    );
  }

  if (phase === 'sample' || phase === 'run') {
    const q = list[idx];
    return (
      <TestShell title={phase === 'sample' ? 'Sample practice (not scored)' : test.title} back="/csss" running={running} right={`${left}s`}>
        <p className="text-xs font-bold text-slate-400">
          {DOMAINS.find((d) => d.id === q.domain)!.label} • {idx + 1} of {list.length}
        </p>
        <Runner key={`${phase}-${idx}`} q={q} onDone={answer} onTick={setLeft} />
      </TestShell>
    );
  }

  const a = analyseCsss(responses);
  const weakest = [...a.domains].sort((x, y) => x.accuracy - y.accuracy)[0];
  return (
    <TestShell title={test.title} back="/csss">
      <ProUpsellMarker done />
      <div className={card}>
        <p className="text-xs font-bold text-emerald-400 uppercase">Instant result</p>
        <h2 className="text-2xl font-black text-white">{a.correct} / {a.total} correct ({a.accuracy}%)</h2>
        <p className="text-xs text-slate-400 mt-1">
          Average {a.avgSeconds.toFixed(1)}s per question • {a.timeouts} timed out{note && ` • ${note}`}
        </p>
      </div>

      <div className={`${card} space-y-4`}>
        <h3 className="text-sm font-black text-white">Ability-wise analysis</h3>
        {a.domains.map((d) => (
          <div key={d.id} className="space-y-1">
            <div className="flex justify-between text-xs font-bold text-white">
              <span>{d.label}</span><span>{d.correct}/{d.total} • {d.accuracy}%</span>
            </div>
            <div className="h-2 rounded bg-slate-800"><div className="h-2 rounded bg-amber-500" style={{ width: `${d.accuracy}%` }} /></div>
            <p className="text-[11px] text-slate-400">
              {d.avgSeconds.toFixed(1)}s of {d.seconds}s used on average • {d.timeouts} timed out • {d.verdict}
            </p>
          </div>
        ))}
        <p className="text-xs text-amber-300">Work on next: <b>{weakest.label}</b>. {weakest.tip}</p>
      </div>

      <Trend history={history} />

      <details className={card}>
        <summary className="text-sm font-black text-white cursor-pointer">Review every question</summary>
        <div className="mt-3 space-y-4">
          {questions.map((q, i) => {
            const r = responses[i];
            const show = (k: number) => {
              const o = q.options[k];
              return typeof o === 'string' ? <b>{o}</b> : <Fig f={o} />;
            };
            return (
              <div key={i} className="border-t border-slate-800 pt-3 space-y-2">
                {q.memorise && <p className="text-xs text-slate-400">Shown: {q.memorise.text}</p>}
                <Stem q={q} />
                <div className={`text-xs flex flex-wrap items-center gap-2 ${r.correct ? 'text-emerald-400' : 'text-red-400'}`}>
                  Your answer: {r.chosen === null ? <b>Timed out</b> : show(r.chosen)}
                  {!r.correct && <span className="text-emerald-400 flex items-center gap-2">Correct: {show(q.answer)}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </details>

      <div className="flex gap-3">
        <button type="button" className={primary} onClick={() => { setIdx(0); setResponses([]); setNote(''); setPhase('intro'); }}>Retry</button>
        <Link href="/csss" className="px-5 py-3 rounded-xl bg-slate-800 text-white text-sm font-bold">More tests</Link>
      </div>
    </TestShell>
  );
}
