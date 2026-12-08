'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AdminHeader, Status } from '@/components/AdminUi';
import { examOf, geminiPrompt, promptBody } from '@/lib/chapters';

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
  // One exam per prompt, because NDA and CDS use different chapter lists.
  const exam = pending.length ? examOf(pending[0].t.series_id || '') : 'nda';
  const batch = pending.filter((x: any) => examOf(x.t.series_id || '') === exam).slice(0, BATCH);

  const copyPrompt = async () => {
    const body = promptBody(batch);
    const text = geminiPrompt(body, exam);
    try {
      await navigator.clipboard.writeText(text);
      setShown('');
      setMessage(`Copied ${batch.length} questions. Paste into Gemini, then paste its code below.`);
    } catch {
      setShown(text);
      setMessage('Copy the prompt from the box below.');
    }
  };

  const [auto, setAuto] = useState('');
  const stop = useRef(false);

  const post = async (body: object) => {
    const res = await fetch('/api/admin/chapters', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, d };
  };

  // Sorts batch after batch with the server's AI key, then builds the chapter sets once.
  const sortAll = async () => {
    setBusy(true);
    setMessage('');
    setPreview(null);
    stop.current = false;
    const ids = chosen.map((t) => t.id);
    let sorted = 0;
    let waits = 0;
    let problem = '';
    const skip: number[] = [];
    setAuto('Starting…');
    try {
      while (!stop.current) {
        const { ok, status, d } = await post({ auto: true, ids, skip });
        if (status === 429 && waits < 10) {
          waits++;
          setAuto(`${sorted} sorted. AI limit reached, waiting 30 seconds…`);
          await new Promise((r) => setTimeout(r, 30000));
          continue;
        }
        if (!ok) { problem = d.error || 'Request failed'; break; }
        waits = 0;
        sorted += d.tagged;
        if (d.skip) skip.push(d.skip);
        if (!d.left) break;
        setAuto(`${sorted} sorted, ${d.left} to go. Keep this page open.`);
      }
      setAuto('Building chapter tests…');
      const built = await post({ build: true });
      if (!built.ok) problem = built.d.error || 'Could not build the chapter tests';
      setMessage(problem ? `Error: ${problem} (${sorted} questions were sorted and saved. Press the button again to continue.)` : `Done. ${sorted} questions sorted into ${built.d.sets} chapter sets.${skip.length ? ` Some questions in ${skip.length} test(s) could not be placed; use the manual option for those.` : ''}`);
    } catch {
      setMessage('Error: connection lost. Press the button again to continue.');
    }
    setAuto('');
    setBusy(false);
    await load();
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

      <section className="p-4 rounded-xl bg-slate-900 border border-amber-500/40 space-y-3">
        <h2 className="text-sm font-black text-white">Automatic</h2>
        <p className="text-xs text-slate-400">One tap sorts every unsorted question (or only the ticked tests below) and builds the chapter tests. Nothing to copy.</p>
        <div className="flex gap-2">
          <button type="button" disabled={busy || !tests.length} onClick={sortAll} className={`${btn} bg-amber-500 text-slate-950`}>
            {auto ? 'Sorting…' : `Sort ${pending.length} questions automatically`}
          </button>
          {auto && <button type="button" onClick={() => { stop.current = true; }} className={`${btn} bg-slate-800`}>Stop</button>}
        </div>
        {auto && <p className="text-xs font-bold text-amber-300">{auto}</p>}
      </section>

      <section className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
        <h2 className="text-sm font-black text-white">Manual: 1. Get the code from Gemini</h2>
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
