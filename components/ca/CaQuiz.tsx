'use client';

import React, { useState } from 'react';
import { CheckCircle2, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { CaQuizQuestion } from '@/lib/current-affairs';

type Props = {
  day: string;
  questions: CaQuizQuestion[];
  best: { score: number; total: number } | null;
  onFinished: (score: number, total: number) => void;
};

export function CaQuiz({ day, questions, best, onFinished }: Props) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  if (!questions.length) {
    return (
      <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center text-sm text-slate-400">
        Today&apos;s quiz isn&apos;t ready yet. Swipe the cards first and check back soon.
      </div>
    );
  }

  const q = questions[i];

  const choose = (k: number) => {
    if (picked !== null) return;
    setPicked(k);
    if (k === q.answer) setScore((s) => s + 1);
  };

  const next = () => {
    if (i + 1 >= questions.length) {
      const final = score;
      setDone(true);
      onFinished(final, questions.length);
      fetch('/api/current-affairs/quiz', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ day, score: final, total: questions.length }),
      }).catch(() => {});
      return;
    }
    setI(i + 1);
    setPicked(null);
  };

  const restart = () => {
    setI(0);
    setPicked(null);
    setScore(0);
    setDone(false);
  };

  if (done) {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <div className="max-w-lg mx-auto p-8 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-4 pop-in">
        <Trophy className="w-12 h-12 text-amber-400 mx-auto" />
        <p className="text-4xl font-black text-white">
          {score}/{questions.length}
        </p>
        <p className="text-sm text-slate-300">
          {pct >= 80 ? 'Sharp! You are reading the news like an officer.' : pct >= 50 ? 'Good effort. Revise your saved cards once more.' : 'Read the cards again and retry. Small daily wins add up.'}
        </p>
        {best && best.score > score && <p className="text-xs text-slate-500">Your best today: {best.score}/{best.total}</p>}
        <button onClick={restart} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 text-sm font-bold">
          <RotateCcw className="w-4 h-4" /> Try again
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto space-y-4">
      <div className="flex items-center justify-between text-xs font-bold text-slate-400">
        <span>
          Question {i + 1} of {questions.length}
        </span>
        <span className="text-amber-400">Score {score}</span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full bg-amber-500 transition-all duration-300" style={{ width: `${(i / questions.length) * 100}%` }} />
      </div>
      <div key={i} className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-4 feed-line">
        <h3 className="text-base sm:text-lg font-black text-white leading-snug">{q.q}</h3>
        <div className="grid gap-2.5">
          {q.options.map((opt, k) => {
            const isRight = picked !== null && k === q.answer;
            const isWrong = picked === k && k !== q.answer;
            return (
              <button
                key={k}
                type="button"
                onClick={() => choose(k)}
                disabled={picked !== null}
                className={`text-left px-4 py-3 rounded-xl border text-sm font-semibold transition flex items-center justify-between gap-2 ${
                  isRight
                    ? 'bg-emerald-500/15 border-emerald-500 text-emerald-200'
                    : isWrong
                    ? 'bg-red-500/15 border-red-500 text-red-200'
                    : picked !== null
                    ? 'bg-slate-950 border-slate-800 text-slate-500'
                    : 'bg-slate-950 border-slate-700 text-slate-200 hover:border-amber-500 hover:bg-slate-800'
                }`}
              >
                <span>
                  <span className="text-slate-500 mr-2">{String.fromCharCode(65 + k)}.</span>
                  {opt}
                </span>
                {isRight && <CheckCircle2 className="w-5 h-5 shrink-0" />}
                {isWrong && <XCircle className="w-5 h-5 shrink-0" />}
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className="space-y-3">
            {q.explain && <p className="text-xs text-slate-400 bg-slate-950 rounded-xl p-3 border border-slate-800">{q.explain}</p>}
            <button onClick={next} className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black">
              {i + 1 >= questions.length ? 'See my score' : 'Next question →'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
