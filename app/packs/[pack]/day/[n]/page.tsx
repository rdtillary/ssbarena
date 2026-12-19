'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Lock, Mic, Square } from 'lucide-react';
import { getPack, SESSION_PLAN, titlesFor } from '@/lib/packs';
import { usePackBuy } from '@/components/PackBuy';
import { PackSignIn } from '@/components/PackSignIn';

type Day = {
  day: number;
  note: string;
  speak: { prompt: string; seconds: number; tip: string };
  words: { word: string; meaning: string; example: string }[];
  quiz: { question: string; options: string[]; answer: number }[];
  interview: { question: string; tip: string; model: string }[];
};

const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const box = 'p-4 rounded-2xl bg-slate-900 border border-slate-800';
const primary = 'px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black disabled:opacity-40';

// Records the learner and plays the take back. Nothing is uploaded: it stays on this device.
function Recorder({ target }: { target: number }) {
  const [recording, setRecording] = useState(false);
  const [secs, setSecs] = useState(0);
  const [takes, setTakes] = useState<{ url: string; secs: number }[]>([]);
  const [err, setErr] = useState('');
  const rec = useRef<MediaRecorder | null>(null);
  const started = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
      try { rec.current?.stream.getTracks().forEach((t) => t.stop()); } catch {}
    },
    []
  );

  const start = async () => {
    setErr('');
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(media);
      const chunks: BlobPart[] = [];
      r.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      r.onstop = () => {
        media.getTracks().forEach((t) => t.stop());
        if (timer.current) clearInterval(timer.current);
        const url = URL.createObjectURL(new Blob(chunks, { type: r.mimeType || 'audio/webm' }));
        setTakes((t) => [{ url, secs: Math.round((Date.now() - started.current) / 1000) }, ...t].slice(0, 3));
        setRecording(false);
      };
      r.start();
      rec.current = r;
      started.current = Date.now();
      setSecs(0);
      timer.current = setInterval(() => setSecs(Math.round((Date.now() - started.current) / 1000)), 500);
      setRecording(true);
    } catch {
      setErr('Microphone is blocked. Allow mic access in your browser to record yourself.');
    }
  };
  const stop = () => {
    if (rec.current && rec.current.state !== 'inactive') rec.current.stop();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        {recording ? (
          <button type="button" onClick={stop} className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-red-500 text-white text-sm font-black">
            <Square className="w-4 h-4 fill-current" /> Stop
          </button>
        ) : (
          <button type="button" onClick={start} className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-amber-500/40 bg-slate-950 text-amber-400 text-sm font-black">
            <Mic className="w-4 h-4" /> {takes.length ? 'Record another take' : 'Record yourself'}
          </button>
        )}
        <span className={`font-mono text-lg font-black tabular-nums ${recording ? 'text-red-400 animate-pulse' : 'text-slate-500'}`}>
          {clock(secs)} <span className="text-xs text-slate-500">/ {clock(target)}</span>
        </span>
      </div>
      {err && <p className="text-xs text-red-400">{err}</p>}
      {takes.map((t, i) => (
        <div key={t.url} className="space-y-1">
          <p className="text-[11px] font-bold text-slate-400">{i === 0 ? 'Latest take' : `Earlier take ${i}`} · {t.secs}s</p>
          <audio controls src={t.url} className="w-full h-9" />
        </div>
      ))}
      <p className="text-[11px] text-slate-500">Recordings stay on this device and are not uploaded. They are lost when you leave this page.</p>
    </div>
  );
}

function Quiz({ quiz }: { quiz: Day['quiz'] }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const score = quiz.filter((q, i) => picked[i] === q.answer).length;
  const all = Object.keys(picked).length === quiz.length;
  return (
    <div className="space-y-4">
      {quiz.map((q, i) => (
        <div key={i} className="space-y-2">
          <p className="text-sm font-bold text-white">{i + 1}. {q.question}</p>
          <div className="grid sm:grid-cols-2 gap-2">
            {q.options.map((o, k) => {
              const chosen = picked[i] === k;
              const shown = picked[i] !== undefined;
              const tone = !shown ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                : k === q.answer ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                : chosen ? 'bg-red-500/15 border-red-500 text-red-300'
                : 'bg-slate-950 border-slate-800 text-slate-500';
              return (
                <button key={k} type="button" disabled={shown} onClick={() => setPicked({ ...picked, [i]: k })} className={`text-left p-3 rounded-xl border text-sm font-medium ${tone}`}>
                  {o}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {all && <p className="text-sm font-black text-amber-400">You scored {score} / {quiz.length}. {score === quiz.length ? 'Perfect.' : 'Read the green answers once more, then say each correct sentence aloud.'}</p>}
    </div>
  );
}

export default function PackDayPage() {
  const params = useParams();
  const packId = String(params.pack);
  const n = Number(params.n);
  const pack = getPack(packId);
  const title = titlesFor(packId)[n - 1] || `Day ${n}`;

  const [day, setDay] = useState<Day | null>(null);
  const [error, setError] = useState('');
  const [locked, setLocked] = useState(false);
  const [step, setStep] = useState(0);
  const [used, setUsed] = useState<Record<number, boolean>>({});
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [checks, setChecks] = useState<Record<number, boolean>>({});
  const [left, setLeft] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const end = useRef(0);

  const [pending, setPending] = useState(false);

  const load = async () => {
    setError('');
    setLocked(false);
    try {
      const res = await fetch(`/api/packs/${packId}/day/${n}`, { cache: 'no-store' });
      const d = await res.json();
      if (res.status === 402) {
        setPending(Boolean(d.pending));
        return setLocked(true);
      }
      if (!res.ok) throw new Error(d.error);
      setDay(d.day);
    } catch (e: any) {
      setError(e.message || 'Could not load this day.');
    }
  };
  useEffect(() => {
    load();
  }, [packId, n]);

  const { buy, busy, message } = usePackBuy(packId, `${pack?.title || 'Mini pack'} (${pack?.days || 30} days)`, load);

  // The 30-minute clock is a guide: it never stops you.
  useEffect(() => {
    if (left === null) return;
    const t = setInterval(() => setLeft(Math.max(0, Math.ceil((end.current - Date.now()) / 1000))), 500);
    return () => clearInterval(t);
  }, [left === null]);

  const startClock = () => {
    end.current = Date.now() + (pack?.minutesPerDay || 30) * 60000;
    setLeft((pack?.minutesPerDay || 30) * 60);
  };

  const complete = async () => {
    setFinished(true);
    try {
      const res = await fetch(`/api/packs/${packId}/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ day: n }),
      });
      setSaveMsg(res.ok ? 'Day saved to your progress.' : 'Could not save your progress. Try again from the course page.');
    } catch {
      setSaveMsg('Could not save your progress. Check your internet.');
    }
  };

  const shell = (children: React.ReactNode) => (
    <main className="max-w-3xl mx-auto px-4 py-6 pb-24 space-y-4">
      <div className={`flex items-center justify-between gap-3 ${box}`}>
        <Link href={`/packs/${packId}`} className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Course
        </Link>
        <span className="text-xs font-bold text-white truncate">Day {n}: {title}</span>
        <span className={`font-mono font-black text-sm tabular-nums ${left !== null && left < 120 ? 'text-red-400' : 'text-amber-400'}`}>
          {left === null ? '30:00' : clock(left)}
        </span>
      </div>
      {children}
    </main>
  );

  if (!pack || !Number.isInteger(n) || n < 1 || n > pack.days) return shell(<p className="text-sm text-slate-300">Day not found.</p>);
  if (locked) {
    if (pending) return shell(<PackSignIn onDone={() => window.location.reload()} />);
    return shell(
      <div className={`${box} text-center space-y-3 py-8`}>
        <Lock className="w-7 h-7 text-amber-400 mx-auto" />
        <p className="text-sm text-slate-300">Day {n} is part of the {pack.title}. Day 1 is free to try.</p>
        {message && <p role="status" className="text-xs font-bold text-amber-300">{message}</p>}
        <button type="button" onClick={buy} disabled={busy} className={primary}>{busy ? 'Opening Razorpay...' : `Unlock all ${pack.days} days for ₹${pack.priceInr}`}</button>
      </div>
    );
  }
  if (error) return shell(<p className="text-sm text-red-300">{error} <button onClick={load} className="underline font-bold">Retry</button></p>);
  if (!day) return shell(<p className="text-sm text-slate-400">Loading Day {n}…</p>);

  if (finished) {
    return shell(
      <div className={`${box} text-center space-y-3 py-8`}>
        <CheckCircle2 className="w-9 h-9 text-emerald-400 mx-auto" />
        <h1 className="text-xl font-black text-white">Day {n} complete</h1>
        <p className="text-xs text-slate-400">{saveMsg}</p>
        <div className="flex flex-wrap justify-center gap-3">
          {n < pack.days && <Link href={`/packs/${packId}/day/${n + 1}`} className={primary}>Next: Day {n + 1}</Link>}
          <Link href={`/packs/${packId}`} className="px-5 py-3 rounded-xl bg-slate-800 text-white text-sm font-bold">All days</Link>
        </div>
      </div>
    );
  }

  const plan = SESSION_PLAN[step];
  const checklist = [
    'I spoke in short, clear sentences.',
    'I used at least three of today\'s new words.',
    'I did not use uh, um or long pauses.',
    'My voice was steady and my pace was calm.',
    'I listened to my recording once.',
  ];

  return shell(
    <>
      {left === null && (
        <div className={`${box} flex items-center justify-between gap-3`}>
          <p className="text-xs text-slate-300">30 minutes. Five steps. Start the clock when you are ready.</p>
          <button type="button" onClick={startClock} className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-black shrink-0">Start clock</button>
        </div>
      )}

      <div className="grid grid-cols-5 gap-1.5">
        {SESSION_PLAN.map((s, i) => (
          <button key={s.key} type="button" onClick={() => setStep(i)} className={`py-2 rounded-lg text-[10px] font-black leading-tight ${i === step ? 'bg-amber-500 text-slate-950' : i < step ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-900 border border-slate-800 text-slate-400'}`}>
            {i + 1}. {s.label}
          </button>
        ))}
      </div>

      <section className={`${box} space-y-4`}>
        <p className="text-[11px] font-black uppercase text-amber-400">Step {step + 1} of 5 · {plan.label} · about {plan.minutes} min</p>

        {step === 0 && (
          <>
            <p className="text-xs text-slate-400">Read each word and its example aloud. Then make your own sentence and tick it.</p>
            {day.words.map((w, i) => (
              <div key={i} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-lg font-black text-white">{w.word}</p>
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                    <input type="checkbox" checked={Boolean(used[i])} onChange={(e) => setUsed({ ...used, [i]: e.target.checked })} /> Used in my own sentence
                  </label>
                </div>
                <p className="text-sm text-slate-300">{w.meaning}</p>
                <p className="text-xs text-amber-300 italic">{w.example}</p>
              </div>
            ))}
          </>
        )}

        {step === 1 && (
          <>
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-sm text-amber-100">{day.note}</div>
            <Quiz quiz={day.quiz} />
          </>
        )}

        {step === 2 && (
          <>
            <div className="p-4 rounded-xl bg-slate-950 border border-amber-500/30 space-y-2">
              <p className="text-[11px] font-black uppercase text-slate-500">Your task</p>
              <p className="text-base font-bold text-white leading-relaxed">{day.speak.prompt}</p>
              <p className="text-xs text-amber-300">Tip: {day.speak.tip}</p>
              <p className="text-[11px] text-slate-400">Target: about {clock(day.speak.seconds)}. Spend a minute planning, record, listen back, then try once more.</p>
            </div>
            <Recorder target={day.speak.seconds} />
          </>
        )}

        {step === 3 && (
          <>
            <p className="text-xs text-slate-400">Answer each question aloud first, in 20 to 30 seconds. Only then open the tips and the sample answer. Samples are examples: use your own truth.</p>
            {day.interview.map((q, i) => (
              <div key={i} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <p className="text-sm font-bold text-white">{i + 1}. {q.question}</p>
                {revealed[i] ? (
                  <>
                    <p className="text-xs text-amber-300"><b>A good answer covers:</b> {q.tip}</p>
                    <p className="text-xs text-slate-300 leading-relaxed"><b className="text-emerald-400">Sample answer:</b> {q.model}</p>
                  </>
                ) : (
                  <button type="button" onClick={() => setRevealed({ ...revealed, [i]: true })} className="text-xs font-black text-amber-400 underline">I have answered. Show tips and sample</button>
                )}
              </div>
            ))}
          </>
        )}

        {step === 4 && (
          <>
            <p className="text-xs text-slate-400">Be honest. This is only for you.</p>
            {checklist.map((c, i) => (
              <label key={i} className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-200">
                <input type="checkbox" checked={Boolean(checks[i])} onChange={(e) => setChecks({ ...checks, [i]: e.target.checked })} /> {c}
              </label>
            ))}
            <p className="text-xs text-slate-400">Words you used today: {Object.values(used).filter(Boolean).length} of {day.words.length}. Ticked above: {Object.values(checks).filter(Boolean).length} of {checklist.length}.</p>
          </>
        )}

        <div className="flex justify-between gap-3 pt-2">
          <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)} className="px-4 py-2.5 rounded-xl bg-slate-800 text-white text-xs font-bold disabled:opacity-40">← Back</button>
          {step < SESSION_PLAN.length - 1 ? (
            <button type="button" onClick={() => setStep(step + 1)} className={primary}>Next step →</button>
          ) : (
            <button type="button" onClick={complete} className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black">Mark Day {n} complete</button>
          )}
        </div>
      </section>
    </>
  );
}
