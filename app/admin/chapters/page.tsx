'use client';

import React, { useEffect, useState } from 'react';
import { AdminHeader, Status } from '@/components/AdminUi';
import { geminiPrompt } from '@/lib/chapters';

const BATCH = 60;
const btn = 'px-4 py-2 rounded-lg text-xs font-black disabled:opacity-50';

export default function AdminChaptersPage() {
  const [tests, setTests] = useState<any[]>([]);
  const [sets, setSets] = useState(0);
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<any>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState('');

  const load = async () => {
    const res = await fetch('/api/admin/chapters', { cache: 'no-store' });
    const d = await res.json();
    if (!res.ok) return setMessage(`Error: ${d.error}`);
    setTests(d.tests);
    setSets(d.sets);
  };
  useEffect(() => { load(); }, []);

  // One small batch of questions that have no chapter yet (from the ticked tests, or from all).
  const chosen = tests.filter((t) => picked[t.id]);
  const pending = (chosen.length ? chosen : tests).flatMap((t) =>
    t.questions.map((q: any, i: number) => ({ t, q, n: i + 1 })).filter((x: any) => !x.q.chapter)
  );
  const batch = pending.slice(0, BATCH);

  const copyPrompt = async () => {
    let last = 0;
    const body = batch
      .map(({ t, q, n }: any) => {
        const head = t.id === last ? '' : `\n### id ${t.id} | title: ${t.title} | paper: ${t.paper}\n`;
        last = t.id;
        const text = q.q.replace(/\s+/g, ' ');
        // Long questions keep their start and end; options are only needed when the question says little.
        const short = text.length > 200 ? `${text.slice(0, 70)} … ${text.slice(-120)}` : text;
        const options = text.length < 90 ? ` [${q.options.map((o: string) => o.slice(0, 30)).join(' / ')}]` : '';
        return `${head}${n}. ${short}${options}`;
      })
      .join('\n');
    const text = geminiPrompt(body);
    try {
      await navigator.clipboard.writeText(text);
      setShown('');
      setMessage(`Copied ${batch.length} questions. Paste into Gemini, then paste its code below.`);
    } catch {
      setShown(text);
      setMessage('Copy the prompt from the box below.');
    }
  };

  const run = async (apply: boolean) => {
    setBusy(true);
    setMessage('');
    const res = await fetch('/api/admin/chapters', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, apply }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMessage(`Error: ${d.error || 'Request failed'}`);
    setPreview(d);
    if (apply) {
      setCode('');
      setMessage(`Done. ${d.tagged} questions sorted into ${d.sets} chapter sets.`);
      await load();
    }
  };

  return (
    <div className="space-y-4">
      <AdminHeader title="Chapter-wise Segregation" description={`Sort mini mock and PYQ questions into chapters. Chapter sets live: ${sets}`} />
      <Status message={message} />

      <section className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
        <h2 className="text-sm font-black text-white">1. Get the code from Gemini</h2>
        <p className="text-xs text-slate-400">
          Each copy holds up to {BATCH} unsorted questions. Copy, paste into Gemini, paste its code below and segregate. Then copy the next batch. Tick tests to do those first.
        </p>
        <div className="max-h-64 overflow-y-auto divide-y divide-slate-800 rounded-lg border border-slate-800">
          {tests.map((t) => (
            <label key={t.id} className="flex items-center gap-2 px-3 py-2 text-xs text-slate-200">
              <input type="checkbox" checked={Boolean(picked[t.id])} onChange={(e) => setPicked({ ...picked, [t.id]: e.target.checked })} />
              <span className="flex-1 min-w-0 truncate">{t.title}</span>
              <span className={`tabular-nums ${t.tagged === t.questions.length ? 'text-emerald-400' : 'text-slate-500'}`}>{t.tagged}/{t.questions.length}</span>
            </label>
          ))}
        </div>
        <button type="button" disabled={!batch.length} onClick={copyPrompt} className={`${btn} bg-amber-500 text-slate-950`}>
          {batch.length ? `Copy next batch (${batch.length} of ${pending.length} left)` : 'All questions are sorted'}
        </button>
        {shown && <textarea readOnly value={shown} rows={8} onFocus={(e) => e.target.select()} className="w-full p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200" />}
      </section>

      <section className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
        <h2 className="text-sm font-black text-white">2. Paste the code</h2>
        <textarea
          value={code}
          onChange={(e) => { setCode(e.target.value); setPreview(null); }}
          rows={9}
          placeholder='{"ssb_chapters":1,"tests":[{"id":12,"title":"...","map":{"A1":"1-5,9"}}]}'
          className="w-full p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200"
        />
        <div className="flex gap-2">
          <button type="button" disabled={busy || !code.trim()} onClick={() => run(false)} className={`${btn} bg-slate-800`}>Check code</button>
          <button type="button" disabled={busy || !preview?.tagged || preview.applied} onClick={() => (!preview.reset || confirm(`${preview.reset} chapter set(s) change order. Student attempts on those sets will be cleared. Continue?`)) && run(true)} className={`${btn} bg-amber-500 text-slate-950`}>
            {busy ? 'Working…' : 'Segregate into chapters'}
          </button>
        </div>
        {preview && (
          <div className="space-y-2 text-xs">
            <p className="font-bold text-white">{preview.tagged} questions from {preview.tests} test(s) → {preview.sets} chapter sets</p>
            {preview.warnings.length > 0 && (
              <ul className="max-h-40 overflow-y-auto text-amber-300 space-y-0.5">
                {preview.warnings.map((w: string, i: number) => <li key={i}>• {w}</li>)}
              </ul>
            )}
            <ul className="grid sm:grid-cols-2 gap-x-6 text-slate-300">
              {preview.perChapter.map((c: any) => (
                <li key={c.name} className="flex justify-between gap-2 py-0.5 border-b border-slate-800/60"><span>{c.name}</span><b className="tabular-nums">{c.questions}</b></li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
