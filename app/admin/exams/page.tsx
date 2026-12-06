'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminHeader, Status } from '@/components/AdminUi';
import { EXAM_SERIES } from '@/lib/exams';

const SAMPLE = {
  series_id: EXAM_SERIES[0].id,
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

  const load = async () => {
    const res = await fetch('/api/admin/exams', { cache: 'no-store' });
    const d = await res.json();
    if (!res.ok) return setMessage(`Error: ${d.error}`);
    setTests(d.tests);
    setSales(d.sales);
  };
  useEffect(() => {
    load();
  }, []);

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

  return (
    <div className="space-y-4">
      <AdminHeader title="Exam Mock Tests" description={`Import timed tests. New tests stay hidden until you publish them. Series sold: ${sales}`} />
      <Status message={message} />

      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
        <p className="text-xs text-slate-400">
          NDA Maths: 120 questions, 150 min, +2.5 / −0.8333. NDA GAT: 150 questions, 150 min, +4 / −1.3333.
        </p>
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) setJson(await f.text());
          }}
          className="block text-xs text-slate-300"
        />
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
              if (await call('POST', json, 'Imported. Check it, then tap Publish.')) setJson('');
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

      {tests.map((t) => (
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
