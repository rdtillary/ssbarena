'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { OirQuestion } from '@/lib/seo';

export function OirDaily({ q }: { q: OirQuestion }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const answered = chosen !== null;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
      <p className="text-xs uppercase tracking-wide text-amber-400 font-bold">{q.category}</p>
      <p className="text-lg text-white font-semibold whitespace-pre-line">{q.question_text}</p>
      <ul className="grid gap-2">
        {q.options.map((o, i) => {
          const right = answered && i === q.correct_index;
          const wrong = answered && i === chosen && i !== q.correct_index;
          return (
            <li key={i}>
              <button
                type="button"
                disabled={answered}
                onClick={() => setChosen(i)}
                className={`w-full text-left rounded-xl border px-4 py-2.5 text-sm ${
                  right
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                    : wrong
                      ? 'border-red-500 bg-red-500/15 text-red-200'
                      : 'border-slate-700 bg-slate-950 text-slate-100 hover:border-amber-500/60'
                }`}
              >
                <span className="font-bold mr-2">{String.fromCharCode(65 + i)}.</span>
                {o}
              </button>
            </li>
          );
        })}
      </ul>
      {answered && (
        <div className="space-y-3" aria-live="polite">
          <p className={`font-bold ${chosen === q.correct_index ? 'text-emerald-400' : 'text-red-400'}`}>
            {chosen === q.correct_index ? 'Correct!' : `Not quite. The answer is ${String.fromCharCode(65 + q.correct_index)}.`}
          </p>
          {q.explanation && <p className="text-sm text-slate-300">{q.explanation}</p>}
          <p className="text-sm text-slate-300">
            In the real OIR test you get about 40 seconds a question. Try a full timed OIR set to see where you stand.
          </p>
          <Link href="/" className="inline-block rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm px-5 py-2.5">
            Take a free timed OIR set
          </Link>
        </div>
      )}
    </div>
  );
}
