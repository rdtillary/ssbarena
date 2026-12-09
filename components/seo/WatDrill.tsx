'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const SECONDS = 15;

/** Timed WAT drill: one word every 15 seconds, like the real test. Nothing is saved. */
export function WatDrill({ words }: { words: string[] }) {
  const [step, setStep] = useState(-1); // -1 = not started, words.length = done
  const [left, setLeft] = useState(SECONDS);
  const [answers, setAnswers] = useState<string[]>(() => words.map(() => ''));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step < 0 || step >= words.length) return;
    setLeft(SECONDS);
    inputRef.current?.focus();
    const t = setInterval(() => {
      setLeft((s) => {
        if (s <= 1) {
          clearInterval(t);
          setStep((x) => x + 1);
          return SECONDS;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [step, words.length]);

  if (step < 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
        <p className="text-sm text-slate-300">
          {words.length} words, {SECONDS} seconds each. Write the first meaningful sentence that comes to mind.
        </p>
        <button
          type="button"
          onClick={() => setStep(0)}
          className="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm px-5 py-2.5"
        >
          Start today&apos;s timed WAT drill
        </button>
      </div>
    );
  }

  if (step >= words.length) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
        <h3 className="font-bold text-white">Your responses</h3>
        <ol className="space-y-2 text-sm">
          {words.map((w, i) => (
            <li key={w}>
              <span className="font-bold text-amber-400">{w}:</span>{' '}
              <span className="text-slate-200">{answers[i] || <em className="text-slate-500">no response</em>}</span>
            </li>
          ))}
        </ol>
        <p className="text-sm text-slate-300">
          The real test has 60 words in a row. Sign up to take a full 60-word WAT set under exam timing, free.
        </p>
        <Link href="/" className="inline-block rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm px-5 py-2.5">
          Take a full WAT set free
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-amber-500/50 bg-slate-900 p-5 space-y-4" aria-live="polite">
      <div className="flex justify-between text-xs text-slate-400">
        <span>
          Word {step + 1} of {words.length}
        </span>
        <span className={left <= 5 ? 'text-red-400 font-bold' : ''}>{left}s</span>
      </div>
      <p className="text-4xl font-black text-white text-center py-4">{words[step]}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setStep((x) => x + 1);
        }}
      >
        <input
          ref={inputRef}
          value={answers[step]}
          onChange={(e) => setAnswers((a) => a.map((v, i) => (i === step ? e.target.value : v)))}
          className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-slate-100"
          placeholder="Type your sentence and press Enter"
          aria-label={`Your sentence for ${words[step]}`}
        />
      </form>
    </div>
  );
}
