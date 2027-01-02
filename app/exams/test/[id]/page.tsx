'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PrepMeter } from '@/components/PrepBar';
import { CapsuleOfferFor } from '@/components/CapsuleOffer';
import { RichText } from '@/components/RichText';

const LETTERS = ['A', 'B', 'C', 'D'];

const clock = (sec: number) => {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
};

// The capsule page the student came from (?capsule=…): IMA and OTA capsules share tests.
const fromCapsule = () => new URLSearchParams(window.location.search).get('capsule') || undefined;

export default function MockTestPage() {
  const testId = Number(useParams().id);
  const [view, setView] = useState<any>(null);
  const [error, setError] = useState('');
  const [started, setStarted] = useState(false);
  const [first, setFirst] = useState(false); // opened straight after sign-up (lib/first-test.ts)
  useEffect(() => setFirst(new URLSearchParams(window.location.search).has('first')), []);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [marked, setMarked] = useState<Record<number, boolean>>({});
  const [left, setLeft] = useState<number | null>(null);
  const [saveError, setSaveError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const answersRef = useRef<Record<number, number>>({});
  const deadline = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const autoSent = useRef(false);

  const apply = (d: any) => {
    // Time left is measured on the server clock, so a wrong phone clock does not matter.
    deadline.current = Date.now() + (new Date(d.endsAt).getTime() - new Date(d.serverNow).getTime());
    answersRef.current = d.answers;
    setAnswers(d.answers);
    setView(d);
    setLeft(d.submitted ? null : Math.max(0, Math.round((deadline.current - Date.now()) / 1000)));
  };

  const start = async (retake = false) => {
    setError('');
    try {
      const res = await fetch('/api/exams/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ testId, retake, capsule: fromCapsule() }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      autoSent.current = false;
      setIdx(0);
      setMarked({});
      apply(d);
      setStarted(true);
    } catch (e: any) {
      setError(e.message || 'Could not start the test.');
    }
  };

  // Saves run one after another so an older save never overwrites a newer one.
  const send = useCallback((attemptId: number, submit: boolean) => {
    const run = queue.current.then(async () => {
      const res = await fetch(`/api/exams/attempt/${attemptId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: answersRef.current, submit, capsule: fromCapsule() }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      return d;
    });
    queue.current = run.catch(() => {});
    return run;
  }, []);

  const submit = useCallback(async () => {
    if (!view) return;
    setSubmitting(true);
    try {
      const d = await send(view.attemptId, true);
      setSaveError('');
      apply(d);
      window.scrollTo({ top: 0 });
    } catch {
      setSaveError('Submit failed. Check your internet and tap Submit again.');
    }
    setSubmitting(false);
  }, [view, send]);

  const running = started && view && !view.submitted;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft(Math.max(0, Math.round((deadline.current - Date.now()) / 1000))), 500);
    return () => clearInterval(t);
  }, [running]);

  useEffect(() => {
    if (running && left === 0 && !autoSent.current) {
      autoSent.current = true;
      submit();
    }
  }, [running, left, submit]);

  const choose = (option: number | null) => {
    const next = { ...answersRef.current };
    if (option === null) delete next[idx];
    else next[idx] = option;
    answersRef.current = next;
    setAnswers(next);
    send(view.attemptId, false)
      .then(() => setSaveError(''))
      .catch(() => setSaveError('Answer not saved yet. Check your internet.'));
  };

  if (!started) {
    return (
      <main className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-black text-white">{first ? 'Start with one free test' : 'Mock Test'}</h1>
        {first && <p className="text-sm text-slate-300">It is short. You get your score, your rank and every answer explained.</p>}
        <p className="text-xs text-slate-400">
          The timer starts when you begin and keeps running if you leave. Wrong answers carry negative marks.
        </p>
        {error && <p className="text-xs font-bold text-red-300">{error}</p>}
        <button type="button" onClick={() => start()} className="w-full py-3.5 rounded-xl bg-amber-500 text-slate-950 font-black">
          {first ? 'Begin' : 'Begin / Resume Test'}
        </button>
        <Link href={first ? '/' : '/?tab=exam'} className="inline-block text-xs text-slate-400 underline">{first ? 'Skip for now' : 'Back to exams'}</Link>
      </main>
    );
  }

  const { test, result } = view;

  if (view.submitted) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-6 pb-24 space-y-4">
        <Link href={`/exams/${test.series_id}`} className="text-xs font-bold text-slate-400">← Back to series</Link>
        {(() => {
          const stats = view.stats;
          const total = test.questions.length;
          const attempted = result.correct + result.wrong;
          const accuracy = attempted ? Math.round((result.correct / attempted) * 100) : 0;
          const gained = Math.round(result.correct * test.marks_correct * 100) / 100;
          const lost = Math.round(result.wrong * test.marks_wrong * 100) / 100;
          const pct = test.max ? Math.round((result.score / test.max) * 100) : 0;
          // Guessing only pays when accuracy is above this line.
          const breakEven = Math.round((test.marks_wrong / (test.marks_correct + test.marks_wrong)) * 100);
          const tips: string[] = [];
          if (!attempted) tips.push('You did not attempt any question. Start with the ones you are sure of.');
          else {
            if (accuracy >= 80) tips.push(`Strong accuracy (${accuracy}%). You can safely attempt a few more questions to push the score up.`);
            else if (accuracy >= 60) tips.push(`Decent accuracy (${accuracy}%). Revise the wrong ones below to turn them into marks.`);
            else tips.push(`Accuracy is ${accuracy}%. Attempt only the questions you can reason out; wrong answers cost ${Math.round(test.marks_wrong * 100) / 100} marks each.`);
            if (accuracy < breakEven + 10 && result.wrong > 0) tips.push(`Guessing is risky here: you need over ${breakEven}% accuracy for an extra attempt to be worth it.`);
            if (lost > gained * 0.4) tips.push(`Negative marking cost you ${lost} marks. Skipping the doubtful questions would have saved most of it.`);
            if (attempted / total < 0.6) tips.push(`You attempted ${attempted} of ${total}. Work on speed so more questions get a fair try.`);
          }
          if (stats) {
            if (result.score >= stats.avgScore) tips.push(`You scored ${Math.round((result.score - stats.avgScore) * 100) / 100} above the average of ${stats.avgScore}.`);
            else tips.push(`You are ${Math.round((stats.avgScore - result.score) * 100) / 100} marks below the average of ${stats.avgScore}. The review below shows where to gain.`);
          }
          const box = (label: string, value: React.ReactNode, tone = 'text-white') => (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
              <p className={`text-lg font-black ${tone}`}>{value}</p>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">{label}</p>
            </div>
          );
          const cmp = (label: string, mine: number, other: number | null | undefined, unit = '') => {
            if (other === null || other === undefined) return null;
            const max = Math.max(Math.abs(mine), Math.abs(other), 1);
            return (
              <div className="space-y-1">
                <p className="text-[11px] font-bold text-slate-300">{label}</p>
                {[['You', mine, 'bg-amber-500'], ['Average', other, 'bg-slate-500']].map(([n, v, c]: any) => (
                  <div key={n} className="flex items-center gap-2 text-[11px] text-slate-400">
                    <span className="w-14">{n}</span>
                    <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className={`h-full ${c}`} style={{ width: `${Math.max(0, (v / max) * 100)}%` }} />
                    </div>
                    <span className="w-14 text-right font-bold text-slate-200">{v}{unit}</span>
                  </div>
                ))}
              </div>
            );
          };
          return (
            <>
              <section className="p-5 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-2">
                <h1 className="text-base font-black text-white">{test.title}</h1>
                <p className="text-4xl font-black text-amber-400">{result.score} <span className="text-lg text-slate-400">/ {test.max}</span></p>
                <p className="text-xs text-slate-300">{pct}% of the full marks</p>
                {stats && stats.rank && (
                  <p className="text-xs font-bold text-emerald-400">
                    Rank {stats.rank} of {stats.people} · ahead of {stats.beat}% of candidates
                  </p>
                )}
                <button type="button" onClick={() => start(true)} className="px-4 py-2 rounded-lg bg-slate-800 text-xs font-bold">
                  Retake test
                </button>
                {error && <p className="text-xs text-red-300">{error}</p>}
              </section>

              <CapsuleOfferFor seriesId={test.series_id} />

              {view.prep && (
                <section className="p-4 rounded-2xl bg-slate-900 border border-amber-500/40 space-y-2">
                  <div className="flex items-end justify-between gap-3">
                    <h2 className="text-sm font-black text-white">Your preparation</h2>
                    <p className="text-xl font-black text-amber-400 tabular-nums leading-none">{view.prep.percent}%</p>
                  </div>
                  <PrepMeter percent={view.prep.percent} from={view.prep.before} />
                  <p className="text-xs text-slate-300">
                    {view.prep.percent > view.prep.before
                      ? `Up from ${view.prep.before}% with this test. About ${view.prep.marks} of ${view.prep.max} marks secured (estimate).`
                      : 'No rise this time. New questions answered right move the bar up; it never goes down.'}
                  </p>
                  <Link href={`/exams/${test.series_id}`} className="inline-block text-xs font-bold text-amber-400 underline">See your weak and strong chapters</Link>
                </section>
              )}

              <section className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
                <h2 className="text-sm font-black text-white">Your performance</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {box('Attempted', `${attempted}/${total}`)}
                  {box('Correct', result.correct, 'text-emerald-400')}
                  {box('Wrong', result.wrong, 'text-red-400')}
                  {box('Skipped', result.skipped, 'text-slate-300')}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {box('Accuracy', `${accuracy}%`)}
                  {box('Marks gained', `+${gained}`, 'text-emerald-400')}
                  {box('Lost to negatives', `−${lost}`, 'text-red-400')}
                </div>
                <div className="flex h-3 rounded-full overflow-hidden bg-slate-800">
                  <div className="bg-emerald-500" style={{ width: `${(result.correct / total) * 100}%` }} />
                  <div className="bg-red-500" style={{ width: `${(result.wrong / total) * 100}%` }} />
                </div>
              </section>

              {stats && (
                <section className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
                  <h2 className="text-sm font-black text-white">Average performance · {stats.people} candidate{stats.people === 1 ? '' : 's'}</h2>
                  {cmp('Score', result.score, stats.avgScore)}
                  {cmp('Questions attempted', attempted, stats.avgAttempted)}
                  {cmp('Accuracy', accuracy, stats.avgAccuracy, '%')}
                  <p className="text-[11px] text-slate-400">Topper scored {stats.topScore}. Each candidate is counted once, with their latest submitted attempt.</p>
                </section>
              )}

              <section className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                <h2 className="text-sm font-black text-white">Analysis</h2>
                <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                  {tips.map((t, i) => <li key={i}>{t}</li>)}
                </ul>
                <p className="text-[11px] font-bold text-slate-400 pt-1">Question map (tap to jump)</p>
                <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(30px, 1fr))' }}>
                  {test.questions.map((q: any, i: number) => {
                    const a = answers[i];
                    const tone = a === undefined || a === null ? 'bg-slate-800 text-slate-400' : q.answer < 0 ? 'bg-slate-700 text-slate-200' : a === q.answer ? 'bg-emerald-500 text-slate-950' : 'bg-red-500 text-white';
                    return (
                      <a key={i} href={`#q${i + 1}`} className={`h-8 rounded-md text-[11px] font-bold flex items-center justify-center ${tone}`}>{i + 1}</a>
                    );
                  })}
                </div>
                <p className="text-[10px] text-slate-500">Green correct · Red wrong · Grey skipped</p>
              </section>
            </>
          );
        })()}
        {test.questions.map((q: any, i: number) => (
          <div key={i} id={`q${i + 1}`} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2 text-sm scroll-mt-4">
            <p className="font-bold text-white whitespace-pre-wrap">{i + 1}. <RichText text={q.q} /></p>
            {q.image && <img src={q.image} alt="Question figure" className="max-w-full rounded-lg bg-white" />}
            {q.options.map((o: string, k: number) => (
              <p
                key={k}
                className={`px-3 py-1.5 rounded-lg text-xs ${
                  k === q.answer ? 'bg-emerald-500/15 text-emerald-300' : k === answers[i] ? 'bg-red-500/15 text-red-300' : 'text-slate-400'
                }`}
              >
                {LETTERS[k]}. <RichText text={o} />
                {k === q.answer && ' ✓'}
                {k === answers[i] && ' (your answer)'}
              </p>
            ))}
            {q.explanation && <p className="text-xs text-slate-300 whitespace-pre-wrap">{q.explanation}</p>}
          </div>
        ))}
      </main>
    );
  }

  const q = test.questions[idx];
  const total = test.questions.length;
  const answered = Object.keys(answers).length;

  const stat = (label: string, cls: string, n: number) => (
    <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
      <span className={`w-3 h-3 rounded ${cls}`} /> {label} {n}
    </span>
  );
  const markedCount = Object.keys(marked).filter((k) => marked[Number(k)]).length;

  return (
    <main className="max-w-6xl mx-auto px-4 pb-28">
      <div className="sticky top-0 z-30 -mx-4 px-4 py-3 mb-4 bg-[#090D16] border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-white truncate">{test.title}</p>
          <p className="text-[11px] text-slate-400">
            +{test.marks_correct} / −{Math.round(test.marks_wrong * 100) / 100} · {answered}/{total} answered
          </p>
        </div>
        <span className={`text-lg font-black tabular-nums ${left !== null && left < 300 ? 'text-red-400' : 'text-amber-400'}`}>
          {clock(left || 0)}
        </span>
      </div>

      {saveError && <p className="mb-3 text-xs font-bold text-red-300">{saveError}</p>}

      <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-4 items-start">
        {/* Question: text, then the picture, then the four answers */}
        <section className="p-4 sm:p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <p className="text-sm sm:text-base font-bold text-white whitespace-pre-wrap">Q{idx + 1}. <RichText text={q.q} /></p>
          {q.image && (
            <div className="rounded-xl bg-white p-2 flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={q.image} alt={`Figure for question ${idx + 1}`} className="max-w-full max-h-[420px] object-contain" />
            </div>
          )}
          <div className="space-y-2.5">
            {q.options.map((o: string, k: number) => (
              <button
                key={k}
                type="button"
                disabled={left === 0}
                aria-pressed={answers[idx] === k}
                onClick={() => choose(k)}
                className={`block w-full text-left px-4 py-3 rounded-xl border text-sm ${
                  answers[idx] === k ? 'bg-amber-500 border-amber-500 text-slate-950 font-bold' : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                }`}
              >
                {LETTERS[k]}. <RichText text={o} />
              </button>
            ))}
          </div>
          <div className="flex gap-4 text-xs font-bold">
            <button type="button" onClick={() => choose(null)} className="text-slate-400 underline">Clear answer</button>
            <button type="button" onClick={() => setMarked({ ...marked, [idx]: !marked[idx] })} className="text-violet-300 underline">
              {marked[idx] ? 'Unmark review' : 'Mark for review'}
            </button>
          </div>
        </section>

        {/* Progress: all question boxes on the right */}
        <aside className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 lg:sticky lg:top-[76px]">
          <p className="text-xs font-black text-white">Progress · {answered}/{total}</p>
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-emerald-500" style={{ width: `${total ? (answered / total) * 100 : 0}%` }} />
          </div>
          <div className="grid grid-cols-6 sm:grid-cols-10 lg:grid-cols-5 gap-1.5 max-h-[50vh] overflow-y-auto pr-1">
            {test.questions.map((_: any, i: number) => (
              <button
                key={i}
                type="button"
                onClick={() => setIdx(i)}
                aria-label={`Question ${i + 1}`}
                className={`h-9 rounded-lg text-xs font-bold border-2 ${i === idx ? 'border-white' : 'border-transparent'} ${
                  marked[i] ? 'bg-violet-500 text-white' : answers[i] !== undefined ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {stat('Answered', 'bg-emerald-500', answered)}
            {stat('Review', 'bg-violet-500', markedCount)}
            {stat('Left', 'bg-slate-700', total - answered)}
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => confirm(`Submit the test? ${total - answered} unanswered.`) && submit()}
            className="w-full py-3 rounded-xl border border-red-500/50 text-red-300 text-sm font-black disabled:opacity-50"
          >
            {submitting ? 'Submitting…' : 'Submit Test'}
          </button>
        </aside>
      </div>

      {/* Previous / Next stay in one fixed place at the bottom */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-[#090D16]/95 backdrop-blur border-t border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-3 lg:pr-[320px] flex gap-3">
          <button type="button" disabled={idx === 0} onClick={() => setIdx(idx - 1)} className="flex-1 py-3 rounded-xl bg-slate-800 text-sm font-bold disabled:opacity-40">
            ← Previous
          </button>
          <button type="button" disabled={idx === total - 1} onClick={() => setIdx(idx + 1)} className="flex-1 py-3 rounded-xl bg-amber-500 text-slate-950 text-sm font-black disabled:opacity-40">
            Next →
          </button>
        </div>
      </div>
    </main>
  );
}
