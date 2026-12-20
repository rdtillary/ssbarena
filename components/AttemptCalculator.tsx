'use client';

import React, { useMemo, useState } from 'react';
import { evaluate, STAGES, type Profile, type Stage, type EntryResult } from '@/lib/attempt-calc';

type Stream = 'pcm' | 'pcb' | 'commerce' | 'arts';
const STREAMS: [Stream, string][] = [
  ['pcm', 'Science with Maths (PCM)'],
  ['pcb', 'Science without Maths (PCB)'],
  ['commerce', 'Commerce'],
  ['arts', 'Arts / Humanities'],
];

const fmt = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const fmtM = (d: Date) => d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });

const LINKS = [
  ['UPSC (NDA & CDS)', 'https://upsc.gov.in'],
  ['Indian Army', 'https://joinindianarmy.nic.in'],
  ['Indian Navy', 'https://www.joinindiannavy.gov.in'],
  ['Indian Air Force (AFCAT)', 'https://afcat.cdac.in'],
];

function Seg<T extends string | boolean>({ value, onChange, opts }: { value: T; onChange: (v: T) => void; opts: [T, string][] }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${opts.length}, minmax(0,1fr))` }}>
      {opts.map(([v, l]) => (
        <button
          key={String(v)}
          type="button"
          onClick={() => onChange(v)}
          className={`rounded-xl border px-3 py-2.5 text-sm font-semibold ${
            value === v ? 'border-amber-500 bg-amber-500/15 text-amber-300' : 'border-slate-700 bg-slate-900 text-slate-300'
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

const Label = ({ children }: { children: React.ReactNode }) => (
  <p className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-1.5">{children}</p>
);

export function AttemptCalculator() {
  const [dob, setDob] = useState('');
  const [female, setFemale] = useState(false);
  const [married, setMarried] = useState(false);
  const [stage, setStage] = useState<Stage>('e3');
  const [degree, setDegree] = useState<Profile['degree']>('other');
  const [stream, setStream] = useState<Stream | ''>('');
  const pcm12 = stream === 'pcm';
  const [jee, setJee] = useState(false);
  const [ncc, setNcc] = useState(false);
  const [done, setDone] = useState(false);

  const needsDegreeKind = ['d1', 'd2', 'd3', 'grad'].includes(stage);
  const future = stage === 'c10';
  // A BSc with Physics and Maths only counts when 12th had Physics and Maths.
  const effDegree: Profile['degree'] = degree === 'bscpm' && !pcm12 ? 'other' : degree;
  const streamLabel = STREAMS.find(([v]) => v === stream)?.[1] ?? '';
  const results = useMemo<EntryResult[]>(
    () => (done && dob && stream ? evaluate({ dob, female, married, stage, degree: effDegree, pcm12, ncc, jee: pcm12 && jee }) : []),
    [done, dob, stream, female, married, stage, effDegree, pcm12, ncc, jee],
  );
  const now = results.filter((r) => r.status === 'now');
  const later = results.filter((r) => r.status === 'later');
  const no = results.filter((r) => r.status === 'no');
  const maxDob = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <p className="text-xs font-bold tracking-widest text-amber-400">FREE · NO LOGIN</p>
        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">SSB Attempt Calculator</h1>
        <p className="text-slate-300">
          Tell us your date of birth and where you are in studies. We list every officer entry you can apply for (NDA, CDS, AFCAT and
          Army entries) and how many chances you still have.
        </p>
      </section>

      <form
        onSubmit={(e) => { e.preventDefault(); if (dob && stream) setDone(true); }}
        className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5 space-y-4"
      >
        <div>
          <Label>Date of birth</Label>
          <input
            type="date" required value={dob} max={maxDob} min="1985-01-01"
            onChange={(e) => { setDob(e.target.value); setDone(false); }}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white"
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><Label>I am</Label><Seg value={female} onChange={(v) => { setFemale(v); setDone(false); }} opts={[[false, 'Male'], [true, 'Female']]} /></div>
          <div><Label>Marital status</Label><Seg value={married} onChange={(v) => { setMarried(v); setDone(false); }} opts={[[false, 'Unmarried'], [true, 'Married']]} /></div>
        </div>
        <div>
          <Label>Where are you in studies right now?</Label>
          <select
            value={stage} onChange={(e) => { setStage(e.target.value as Stage); setDone(false); }}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white"
          >
            {STAGES.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
          </select>
        </div>
        <div>
          <Label>{future ? 'Stream you will take in Class 11' : 'Your stream in Class 11-12'}</Label>
          <div className="grid grid-cols-2 gap-2">
            {STREAMS.map(([v, l]) => (
              <button
                key={v} type="button"
                onClick={() => { setStream(v); if (v !== 'pcm' && degree === 'bscpm') setDegree('other'); setDone(false); }}
                className={`rounded-xl border px-3 py-2.5 text-sm font-semibold ${
                  stream === v ? 'border-amber-500 bg-amber-500/15 text-amber-300' : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5">
            Navy, Air Force and technical entries need Physics and Maths in 12th. Arts, Commerce and PCB students still have Army entries.
          </p>
        </div>
        {needsDegreeKind && (
          <div>
            <Label>Your degree</Label>
            <select
              value={degree} onChange={(e) => { setDegree(e.target.value as Profile['degree']); setDone(false); }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-white"
            >
              {pcm12 && <option value="bscpm">BSc with Physics and Maths</option>}
              <option value="other">Any other degree (BA, BCom, BSc, BBA, LLB...)</option>
              <option value="eng">Engineering degree (BE / BTech)</option>
            </select>
          </div>
        )}
        <div className={`grid gap-4 ${pcm12 ? 'sm:grid-cols-2' : ''}`}>
          {pcm12 && <div><Label>JEE Main score?</Label><Seg value={jee} onChange={(v) => { setJee(v); setDone(false); }} opts={[[true, 'Yes'], [false, 'No']]} /></div>}
          <div><Label>NCC C certificate?</Label><Seg value={ncc} onChange={(v) => { setNcc(v); setDone(false); }} opts={[[true, 'Yes'], [false, 'No']]} /></div>
        </div>
        {!stream && dob && <p className="text-xs text-amber-300">Pick your stream so we only show entries you qualify for.</p>}
        <button type="submit" disabled={!stream} className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black py-3 text-base disabled:opacity-50">
          Show my entries and attempts
        </button>
      </form>

      {done && (
        <section className="space-y-6" aria-live="polite">
          <div className="rounded-2xl border border-amber-500/50 bg-gradient-to-br from-amber-500/10 to-slate-900 p-5">
            <p className="text-3xl font-black text-white">{now.length + later.length} entries open to you</p>
            <p className="text-sm text-slate-300 mt-1">
              {now.length} in the next 12 months{later.length ? `, ${later.length} more once you qualify or reach the age` : ''}. Worked out for the {streamLabel} stream. A chance is one exam cycle you can still apply in.
            </p>
          </div>

          {now.length > 0 && <Group title="You can apply in the next 12 months" tone="ok" items={now} />}
          {later.length > 0 && <Group title="Open to you later" tone="later" items={later} />}
          {no.length > 0 && <Group title="Not available to you" tone="no" items={no} />}

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-400 space-y-2">
            <p>
              Dates are worked out from the age bands in the latest notifications we could read, repeated for later cycles. Exact notice
              dates, vacancies, marks cut-offs (60% in graduation for AFCAT, 50% for NCC and others) and medical standards can change.
              Always confirm in the official notification before applying. Also check UES, JAG and other direct entries on the Army site.
            </p>
            <p className="flex flex-wrap gap-x-3 gap-y-1">
              {LINKS.map(([l, u]) => (
                <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="text-amber-400 underline">{l}</a>
              ))}
            </p>
            <p>SSB Arena is an independent practice app and is not affiliated with the Government of India or any Services Selection Board.</p>
          </div>
        </section>
      )}
    </div>
  );
}

function Group({ title, tone, items }: { title: string; tone: 'ok' | 'later' | 'no'; items: EntryResult[] }) {
  const color = tone === 'ok' ? 'text-emerald-300' : tone === 'later' ? 'text-sky-300' : 'text-slate-400';
  return (
    <div className="space-y-3">
      <h2 className={`text-sm font-black uppercase tracking-wide ${color}`}>{title} ({items.length})</h2>
      <ul className="space-y-3">
        {items.map((r) => (
          <li key={r.entry.id} className={`rounded-2xl border p-4 ${tone === 'no' ? 'border-slate-800 bg-slate-900/40' : 'border-slate-700 bg-slate-900/70'}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black tracking-widest text-amber-400">{r.entry.group}</p>
                <h3 className="font-black text-white leading-tight">{r.entry.name}</h3>
                <p className="text-xs text-slate-400 mt-0.5">{r.entry.blurb}</p>
              </div>
              {r.next && (
                <div className="text-right shrink-0">
                  <p className="text-2xl font-black text-white leading-none">{r.chances}</p>
                  <p className="text-[10px] text-slate-400">chance{r.chances === 1 ? '' : 's'} left</p>
                </div>
              )}
            </div>
            {r.next ? (
              <div className="mt-3 rounded-xl bg-slate-950/70 border border-slate-800 p-3 text-sm space-y-1">
                <p className="text-slate-200">
                  <span className="font-bold text-white">Next: {r.next.label}</span> · apply by about {fmtM(r.next.closes)}
                  {!r.next.confirmed && <span className="text-slate-500"> (expected)</span>}
                </p>
                <p className="text-xs text-slate-400">Born between {fmt(r.next.from)} and {fmt(r.next.to)}</p>
                <p className="text-xs text-slate-400">Needs: {r.entry.needs}</p>
                {r.chances > 1 && (
                  <p className="text-xs text-slate-400">
                    You stay eligible until {r.cycles.filter((c) => c.ok).slice(-1)[0].label}.
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-300">{r.why} <span className="text-xs text-slate-500">Needs: {r.entry.needs}</span></p>
            )}
            <p className="mt-2 text-[10px] text-slate-500">{r.entry.basis}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
