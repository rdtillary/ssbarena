'use client';

import React, { useMemo, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { compressImage } from '@/lib/compress-image';

interface TestRow {
  id: number;
  title: string;
  question_count: number;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

/** "Mathematics_Mini_Mock_41_Q3.png" -> { key: "mathematicsminimock41", q: 3 } */
export const parseImageName = (name: string) => {
  const m = /^(.*?)[\s_.-]*q(?:uestion)?[\s_.-]*0*(\d+)\.[a-z0-9]+$/i.exec(name.trim());
  return m ? { key: norm(m[1]), q: Number(m[2]) } : null;
};

export function ExamImagePanel({ tests, onDone }: { tests: TestRow[]; onDone?: () => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<{ ok: boolean; text: string }[]>([]);

  const rows = useMemo(
    () =>
      files.map((file) => {
        const p = parseImageName(file.name);
        const test = p ? tests.find((t) => norm(t.title) === p.key) : undefined;
        let problem = '';
        if (!p) problem = 'name must end with _Q<number>, e.g. ..._Q3.png';
        else if (!test) problem = 'no test with this name';
        else if (p.q < 1 || p.q > test.question_count) problem = `${test.title} has only ${test.question_count} questions`;
        return { file, test, q: p?.q ?? 0, problem };
      }),
    [files, tests]
  );
  const ready = rows.filter((r) => !r.problem);

  const upload = async () => {
    setBusy(true);
    setLog([]);
    const byTest = new Map<number, { title: string; imgs: Record<string, string> }>();
    for (const r of ready) {
      try {
        const fd = new FormData();
        fd.append('bucket', 'ppdt-scenes');
        fd.append('file', await compressImage(r.file, 'ppdt-scenes', r.file.name));
        const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
        const d = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(d.error || 'Upload failed');
        const g = byTest.get(r.test!.id) || { title: r.test!.title, imgs: {} };
        g.imgs[String(r.q)] = d.url;
        byTest.set(r.test!.id, g);
      } catch (e: any) {
        setLog((l) => [...l, { ok: false, text: `${r.file.name}: ${e?.message || 'failed'}` }]);
      }
    }
    for (const [id, g] of Array.from(byTest.entries())) {
      const res = await fetch('/api/admin/exams', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, images: g.imgs }),
      });
      const d = await res.json().catch(() => ({}));
      setLog((l) => [...l, res.ok ? { ok: true, text: `${g.title}: ${d.applied} image(s) added` } : { ok: false, text: `${g.title}: ${d.error || 'could not save'}` }]);
    }
    setBusy(false);
    setFiles([]);
    onDone?.();
  };

  return (
    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
      <p className="text-sm font-bold text-white flex items-center gap-2">
        <ImagePlus className="w-4 h-4 text-amber-400" /> Bulk question images
      </p>
      <div className="text-xs text-slate-400 space-y-1">
        <p>Name every image as <span className="font-mono text-amber-300">TestTitle_Q&lt;number&gt;.png</span>. The test title is the title shown below, with spaces written as _ (case does not matter). Question numbers start at 1.</p>
        <p className="font-mono text-slate-300">Mathematics_Mini_Mock_41_Q3.png → question 3 of &quot;Mathematics Mini Mock 41&quot;</p>
        <p className="font-mono text-slate-300">NDA_2023-I_Mathematics_Full_Mock_Q17.jpg</p>
        <p>JPG, PNG, WebP or AVIF, under 5 MB each. Select all images at once. A question that already has an image is replaced.</p>
      </div>
      <input
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={(e) => {
          setLog([]);
          setFiles(Array.from(e.target.files || []));
        }}
        className="block text-xs text-slate-300"
      />
      {rows.length > 0 && (
        <ul className="text-xs font-mono space-y-0.5 max-h-60 overflow-auto">
          {rows.map((r, i) => (
            <li key={i} className={r.problem ? 'text-red-300' : 'text-slate-300'}>
              {r.problem ? '✗' : '✓'} {r.file.name} {r.problem ? `— ${r.problem}` : `→ ${r.test!.title}, Q${r.q}`}
            </li>
          ))}
        </ul>
      )}
      {ready.length > 0 && (
        <button type="button" disabled={busy} onClick={upload} className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-black disabled:opacity-50">
          {busy ? 'Uploading…' : `Upload ${ready.length} image(s)`}
        </button>
      )}
      {log.length > 0 && (
        <ul className="text-xs font-mono space-y-0.5">
          {log.map((l, i) => (
            <li key={i} className={l.ok ? 'text-emerald-400' : 'text-red-300'}>{l.ok ? '✓' : '✗'} {l.text}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
