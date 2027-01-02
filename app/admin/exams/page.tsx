'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminHeader, Status } from '@/components/AdminUi';
import { EXAM_SERIES } from '@/lib/exams';
import { isChapterTest } from '@/lib/chapters';
import { ExamImagePanel } from '@/components/ExamImagePanel';

const SAMPLE = {
  series_id: 'nda-1-2027',
  title: 'Mathematics Full Mock 1',
  paper: 'Mathematics',
  duration_minutes: 150,
  marks_correct: 2.5,
  marks_wrong: 0.8333,
  is_free: false,
  questions: [{ q: 'What is 2 + 3?', options: ['4', '5', '6', '7'], answer: 'B', explanation: '2 + 3 = 5', image: '' }],
};

export default function AdminExamsPage() {
  const [tests, setTests] = useState<any[]>([]);
  const [sales, setSales] = useState(0);
  const [json, setJson] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<{ name: string; text: string }[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [showSets, setShowSets] = useState(false);

  const load = async () => {
    const res = await fetch('/api/admin/exams', { cache: 'no-store' });
    const d = await res.json();
    if (!res.ok) return setMessage(`Error: ${d.error}`);
    setTests(d.tests);
    setSales(d.sales);
  };
  type Bundled = { exam: string; label: string; first: string; second: string; tests: { title: string; questions: number; loaded: boolean }[] };
  const [groups, setGroups] = useState<Bundled[]>([]);
  const loadBundled = async () => {
    const res = await fetch('/api/admin/exams/bundled', { cache: 'no-store' });
    const d = await res.json().catch(() => ({}));
    if (res.ok) setGroups(d.groups || []);
  };
  useEffect(() => {
    load();
    loadBundled();
  }, []);

  const loadPapers = async (g: Bundled) => {
    setBusy(true);
    setMessage(`Loading the ${g.label} papers… this can take a minute.`);
    const res = await fetch('/api/admin/exams/bundled', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ exam: g.exam }) });
    const d = await res.json().catch(() => ({}));
    setMessage(res.ok ? `Added ${d.added} tests to ${g.first} (${d.sets} chapter sets) and ${d.copied} remixed tests to ${g.second} (${d.sets2} chapter sets).` : `Error: ${d.error || 'Import failed'}`);
    setBusy(false);
    await Promise.all([load(), loadBundled()]);
  };

  const call = async (method: string, body: string, ok: string) => {
    setBusy(true);
    setMessage('');
    const res = await fetch('/api/admin/exams', { method, headers: { 'Content-Type': 'application/json' }, body });
    const d = await res.json().catch(() => ({}));
    setMessage(res.ok ? ok : `Error: ${d.error || 'Request failed'}`);
    setBusy(false);
    if (res.ok) await load();
    return res.ok;
  };

  const [copyFrom, setCopyFrom] = useState('nda-1-2027');
  const [copyTo, setCopyTo] = useState('nda-2-2027');
  const copyCapsule = async () => {
    if (!confirm(`Copy every test of ${copyFrom} into ${copyTo}, remixed? Tests ${copyTo} already has are skipped.`)) return;
    setBusy(true);
    setMessage('Copying… this can take a minute.');
    const res = await fetch('/api/admin/exams/copy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ from: copyFrom, to: copyTo }) });
    const d = await res.json().catch(() => ({}));
    setMessage(res.ok ? `Copied ${d.copied} tests (${d.skipped} already there). ${d.sets} chapter sets ready.` : `Error: ${d.error || 'Copy failed'}`);
    setBusy(false);
    await load();
  };

  const importFiles = async () => {
    setBusy(true);
    setMessage('');
    const out: string[] = [];
    let okCount = 0;
    for (const f of files) {
      const res = await fetch('/api/admin/exams', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: f.text });
      const d = await res.json().catch(() => ({}));
      if (res.ok) okCount++;
      out.push(res.ok ? (d.skipped ? `✓ ${f.name}: already uploaded, skipped` : `✓ ${f.name}: ${d.count} questions, published`) : `✗ ${f.name}: ${d.error || 'Failed'}`);
      setLog([...out]);
    }
    setMessage(`Imported ${okCount} of ${files.length} files and published them.`);
    setFiles([]);
    setBusy(false);
    await load();
  };

  return (
    <div className="space-y-4">
      <AdminHeader title="Exam Capsules" description={`Import timed tests. Imported tests are published automatically. Capsules sold: ${sales}`} />
      <Status message={message} />

      {groups.map((g) => (
        <div key={g.exam} className="p-4 rounded-xl bg-slate-900 border border-amber-500/40 space-y-3">
          <p className="text-sm font-bold text-white">{g.label} previous year papers and mini tests ({g.tests.filter((t) => t.loaded).length} of {g.tests.length} on the site)</p>
          <p className="text-xs text-slate-400">
            Ready-made {g.label} tests with answers, figures and chapter tags. One tap adds the new ones to {g.first}, copies them remixed into {g.second} and builds the chapter-wise sets of both.
          </p>
          <details>
            <summary className="text-xs text-slate-400 cursor-pointer">Show the list</summary>
            <ul className="mt-2 text-xs text-slate-300 grid sm:grid-cols-2 gap-1">
              {g.tests.map((t) => <li key={t.title}>{t.loaded ? '✓' : '•'} {t.title} · {t.questions} Q</li>)}
            </ul>
          </details>
          <button type="button" disabled={busy || g.tests.every((t) => t.loaded)} onClick={() => loadPapers(g)} className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-black disabled:opacity-50">
            {g.tests.every((t) => t.loaded) ? 'All loaded' : `Load ${g.tests.filter((t) => !t.loaded).length} new ${g.label} tests`}
          </button>
        </div>
      ))}

      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
        <p className="text-sm font-bold text-white">Make a capsule from another</p>
        <p className="text-xs text-slate-400">
          Copies every mini test and PYQ with the questions and options reordered and the mini tests renumbered, then builds its chapter sets.
          Run it again after adding tests to the source: only new tests are copied.
        </p>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)} className="px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200">
            {EXAM_SERIES.filter((s) => !s.testsFrom).map((s) => <option key={s.id} value={s.id}>{s.short}</option>)}
          </select>
          <span className="text-slate-400">into</span>
          <select value={copyTo} onChange={(e) => setCopyTo(e.target.value)} className="px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200">
            {EXAM_SERIES.filter((s) => !s.testsFrom).map((s) => <option key={s.id} value={s.id}>{s.short}</option>)}
          </select>
          <button type="button" disabled={busy || copyFrom === copyTo} onClick={copyCapsule} className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-black disabled:opacity-50">
            Copy and remix
          </button>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
        <p className="text-xs text-slate-400">
          NDA Maths: 120 questions, 150 min, +2.5 / −0.8333. NDA GAT: 150 questions, 150 min, +4 / −1.3333.
          <br />
          CDS English and CDS GK: 120 questions, 120 min, +0.8333 / −0.2778 (paper: &quot;English&quot; or &quot;General Knowledge&quot;). CDS Elementary Maths: 100 questions, 120 min, +1 / −0.3333 (paper: &quot;Elementary Maths&quot;).
          Use a series_id that starts with cds (cds-1-2027, cds-2-2027).
        </p>
        <input
          type="file"
          multiple
          accept=".json,application/json"
          onChange={async (e) => {
            const list = Array.from(e.target.files || []);
            setLog([]);
            setFiles(await Promise.all(list.map(async (f) => ({ name: f.name, text: await f.text() }))));
          }}
          className="block text-xs text-slate-300"
        />
        {files.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs text-slate-300">{files.length} file(s) selected: {files.map((f) => f.name).join(', ')}</p>
            <button type="button" disabled={busy} onClick={importFiles} className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-black disabled:opacity-50">
              Import {files.length} file(s)
            </button>
          </div>
        )}
        {log.length > 0 && (
          <ul className="text-xs font-mono text-slate-300 space-y-0.5">
            {log.map((l, i) => <li key={i}>{l}</li>)}
          </ul>
        )}
        <textarea
          value={json}
          onChange={(e) => setJson(e.target.value)}
          rows={10}
          placeholder="Paste test JSON here"
          className="w-full p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200"
        />
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy || !json.trim()}
            onClick={async () => {
              if (await call('POST', json, 'Imported and published.')) setJson('');
            }}
            className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-black disabled:opacity-50"
          >
            Import test
          </button>
          <button type="button" onClick={() => setJson(JSON.stringify(SAMPLE, null, 2))} className="px-4 py-2 rounded-lg bg-slate-800 text-xs font-bold">
            Show format
          </button>
        </div>
      </div>

      <ExamImagePanel tests={tests.filter((t) => !isChapterTest(t))} onDone={load} />

      {tests.some(isChapterTest) && (
        <button type="button" onClick={() => setShowSets(!showSets)} className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-bold">
          {showSets ? 'Hide' : 'Show'} chapter-wise sets ({tests.filter(isChapterTest).length})
        </button>
      )}

      {tests.filter((t) => !isChapterTest(t) || showSets).map((t) => (
        <div key={t.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <p className="text-sm font-bold text-white">{t.title}</p>
          <p className="text-xs text-slate-400">
            {t.series_id} · {t.paper} · {t.question_count} questions · {t.duration_minutes} min
          </p>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <button type="button" disabled={busy} onClick={() => call('PATCH', JSON.stringify({ id: t.id, is_published: !t.is_published }), 'Saved.')} className={`px-3 py-1.5 rounded-lg ${t.is_published ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500 text-slate-950'}`}>
              {t.is_published ? 'Published (tap to hide)' : 'Publish'}
            </button>
            <button type="button" disabled={busy} onClick={() => call('PATCH', JSON.stringify({ id: t.id, is_free: !t.is_free }), 'Saved.')} className="px-3 py-1.5 rounded-lg bg-slate-800">
              {t.is_free ? 'Free' : 'Paid'}
            </button>
            <Link href={`/exams/test/${t.id}`} className="px-3 py-1.5 rounded-lg bg-slate-800">Preview</Link>
            <button
              type="button"
              disabled={busy}
              onClick={() => confirm(`Delete "${t.title}" and all its attempts?`) && call('DELETE', JSON.stringify({ id: t.id }), 'Deleted.')}
              className="px-3 py-1.5 rounded-lg bg-red-600/20 text-red-300"
            >
              Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
