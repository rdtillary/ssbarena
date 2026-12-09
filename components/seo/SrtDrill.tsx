'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

const PER_SITUATION = 30; // 60 situations in 30 minutes in the real test

/** SRT drill: answer the day's situations against the real-test pace. Nothing is saved. */
export function SrtDrill({ situations }: { situations: string[] }) {
  const total = situations.length * PER_SITUATION;
  const [running, setRunning] = useState(false);
  const [left, setLeft] = useState(total);
  const [done, setDone] = useState(false);
  const [answers, setAnswers] = useState<string[]>(() => situations.map(() => ''));

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setLeft((s) => {
        if (s <= 1) {
          clearInterval(t);
          setRunning(false);
          setDone(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [running]);

  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, '0');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3">
        <span className="text-sm text-slate-300">
          Real-test pace: {PER_SITUATION} seconds a situation
        </span>
        {!running && !done ? (
          <button
            type="button"
            onClick={() => setRunning(true)}
            className="rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-3 py-1.5"
          >
            Start {mm}:{ss} timer
          </button>
        ) : (
          <span className={`font-mono font-bold ${left <= 30 ? 'text-red-400' : 'text-amber-400'}`} aria-live="polite">
            {done ? "Time's up" : `${mm}:${ss}`}
          </span>
        )}
      </div>

      <ol className="space-y-4">
        {situations.map((s, i) => (
          <li key={s} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-2">
            <p className="text-slate-100">
              <span className="font-bold text-amber-400">{i + 1}.</span> {s}
            </p>
            <textarea
              value={answers[i]}
              disabled={done}
              onChange={(e) => setAnswers((a) => a.map((v, j) => (j === i ? e.target.value : v)))}
              rows={2}
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-slate-100 disabled:opacity-70"
              placeholder="What would he do? Write it as an action."
              aria-label={`Your response to situation ${i + 1}`}
            />
          </li>
        ))}
      </ol>

      {done && (
        <div className="rounded-2xl border border-amber-500/50 bg-slate-900 p-5 space-y-3">
          <p className="text-sm text-slate-200">
            Done. In the real test you would now be at situation {situations.length} of 60. Sign up to take the full
            60-situation SRT set under exam timing.
          </p>
          <Link href="/" className="inline-block rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm px-5 py-2.5">
            Take a full SRT set free
          </Link>
        </div>
      )}
    </div>
  );
}
