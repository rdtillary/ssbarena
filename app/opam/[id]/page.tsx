'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { TestShell, ProLocked, Trend, card, primary } from '@/components/TestShell';
import { ProUpsellMarker } from '@/components/ProUpsellPopup';
import { getOpamTest, buildOpam, analyseOpam, OPAM_CHOICES } from '@/lib/opam';
import { saveAttempt, HistoryEntry } from '@/lib/test-history';
import { usePro } from '@/lib/use-pro';

const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function OpamTestPage() {
  const id = Number(useParams().id);
  const test = getOpamTest(id);
  const { supabase, ready, isPro } = usePro();
  const items = useMemo(() => (test ? buildOpam(test) : []), [id]);

  const [phase, setPhase] = useState<'intro' | 'run' | 'done'>('intro');
  const [idx, setIdx] = useState(0);
  const [cursor, setCursor] = useState<number | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [left, setLeft] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [note, setNote] = useState('');
  const endRef = useRef(0);
  const answersRef = useRef<(number | null)[]>([]);
  const finished = useRef(false);

  const finish = async () => {
    if (finished.current || !test) return;
    finished.current = true;
    setPhase('done');
    const given = items.map((_, i) => answersRef.current[i] ?? null);
    const a = analyseOpam(items, given);
    if (!a.answered) return;
    const res = await saveAttempt(
      supabase, 'OPAM',
      // The trend tracks answer consistency: personality has no "score" to chase.
      { testId: String(test.id), title: test.title, score: a.consistency ?? 0, date: new Date().toISOString() },
      { scenario_id: test.id, total_score: a.answered, max_score: a.total, payload: { answers: given, consistency: a.consistency } }
    );
    setHistory(res.history);
    setNote(res.saved ? 'Saved to your Vault.' : 'Saved on this device only.');
  };

  useEffect(() => {
    if (phase !== 'run') return;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((endRef.current - Date.now()) / 1000));
      setLeft(s);
      if (!s) finish();
    }, 500);
    return () => clearInterval(t);
  }, [phase]);

  const move = () => setCursor((c) => (c === null ? 0 : (c + 1) % OPAM_CHOICES.length));
  const lock = () => {
    if (cursor === null) return;
    answersRef.current[idx] = cursor;
    setAnswers([...answersRef.current]);
    setCursor(null);
    if (idx + 1 < items.length) setIdx(idx + 1);
    else finish();
  };

  useEffect(() => {
    if (phase !== 'run') return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.key === 'ArrowRight') move();
      else lock();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  if (!ready) return <TestShell title="OPAM" back="/opam"><p className="text-sm text-slate-400">Loading…</p></TestShell>;
  if (!test) return <TestShell title="OPAM" back="/opam"><p className="text-sm text-slate-400">This test could not be found.</p></TestShell>;
  if (!test.is_free && !isPro) return <ProLocked title={test.title} back="/opam" />;

  const begin = () => {
    answersRef.current = [];
    finished.current = false;
    setAnswers([]);
    setIdx(0);
    setCursor(null);
    setNote('');
    endRef.current = Date.now() + test.minutes * 60000;
    setLeft(test.minutes * 60);
    setPhase('run');
  };

  if (phase === 'intro') {
    return (
      <TestShell title={test.title} back="/opam">
        <div className={`${card} space-y-3`}>
          <h1 className="text-xl font-black text-white">{test.title}</h1>
          <ul className="text-sm text-slate-300 list-disc pl-5 space-y-1">
            <li>{items.length} statements in {test.minutes} minutes.</li>
            <li><b>→</b> moves between the four choices, <b>←</b> locks your answer.</li>
            <li>You cannot go back.</li>
            <li>Answer as you really are, not as you think an officer should answer.</li>
          </ul>
          <button type="button" className={primary} onClick={(e) => { e.currentTarget.blur(); begin(); }}>Start</button>
        </div>
      </TestShell>
    );
  }

  if (phase === 'run') {
    return (
      <TestShell title={test.title} back="/opam" running right={clock(left)}>
        <p className="text-xs font-bold text-slate-400">Statement {idx + 1} of {items.length}</p>
        <div className={`${card} space-y-3`}>
          <p className="text-base font-bold text-white leading-relaxed min-h-[3rem]">{items[idx].text}</p>
          {OPAM_CHOICES.map((c, i) => (
            <button key={c} type="button" aria-pressed={cursor === i} onClick={(e) => { e.currentTarget.blur(); setCursor(i); }}
              className={`w-full text-left p-3.5 rounded-xl border text-sm font-medium ${cursor === i ? 'bg-amber-500/15 border-amber-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-300'}`}>
              {c}
            </button>
          ))}
          <div className="flex justify-between gap-3">
            <button type="button" disabled={cursor === null} onClick={(e) => { e.currentTarget.blur(); lock(); }} className={`${primary} disabled:opacity-40`}>← Lock answer</button>
            <button type="button" onClick={(e) => { e.currentTarget.blur(); move(); }} className="px-5 py-3 rounded-xl bg-slate-800 text-white text-sm font-bold">Next choice →</button>
          </div>
        </div>
      </TestShell>
    );
  }

  const a = analyseOpam(items, items.map((_, i) => answers[i] ?? null));
  return (
    <TestShell title={test.title} back="/opam">
      <ProUpsellMarker done />
      <div className={card}>
        <p className="text-xs font-bold text-emerald-400 uppercase">OPAM practice report</p>
        <h2 className="text-2xl font-black text-white">
          Consistency: {a.consistency === null ? 'not enough answers' : `${a.consistency}%`}
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          {a.answered} / {a.total} answered • Idealised answers {a.idealised}%{note && ` • ${note}`}
        </p>
        {a.flags.map((f) => <p key={f} className="text-xs text-amber-300 mt-2">⚠ {f}</p>)}
      </div>

      {a.answered > 0 && (
        <>
          <div className="grid sm:grid-cols-2 gap-3">
            {[{ h: 'Highest self-ratings', list: a.strengths }, { h: 'Areas to reflect on', list: a.growth }].map((g) => (
              <div key={g.h} className={card}>
                <h3 className="text-sm font-black text-white">{g.h}</h3>
                {g.list.map((q) => <p key={q.name} className="text-xs text-slate-300 mt-1.5">{q.name} ({q.score})</p>)}
              </div>
            ))}
          </div>

          <div className={`${card} space-y-3`}>
            <h3 className="text-sm font-black text-white">All 15 qualities (self-rating, out of 100)</h3>
            {a.qualities.map((q) => (
              <div key={q.name} className="space-y-1">
                <div className="flex justify-between text-xs font-bold text-white">
                  <span>{q.name}</span><span>{q.score ?? '—'}</span>
                </div>
                <div className="h-2 rounded bg-slate-800"><div className="h-2 rounded bg-amber-500" style={{ width: `${q.score ?? 0}%` }} /></div>
                {q.gap !== null && q.gap > 0.4 && <p className="text-[11px] text-amber-300">Your answers on this quality contradict each other.</p>}
              </div>
            ))}
            <p className="text-[11px] text-slate-500">
              These show how you described yourself. They are not an official assessment of your officer-like qualities.
            </p>
          </div>
        </>
      )}

      {history.length > 1 && <p className="text-xs text-slate-400">The chart below shows answer consistency over your attempts.</p>}
      <Trend history={history} />

      <div className="flex gap-3">
        <button type="button" className={primary} onClick={() => setPhase('intro')}>Retry</button>
        <Link href="/opam" className="px-5 py-3 rounded-xl bg-slate-800 text-white text-sm font-bold">More tests</Link>
      </div>
    </TestShell>
  );
}
