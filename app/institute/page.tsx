'use client';

import Link from 'next/link';
import { useBrand } from '@/components/institute/BrandProvider';
import { BrandMark } from '@/components/institute/BrandMark';
import { expiredMessage } from '@/lib/institute';

export default function StudyMaterialPage() {
  const { ready, membership } = useBrand();
  const { institute, active, materials = [] } = membership;

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 space-y-4">
      <Link href="/" className="text-xs font-bold text-slate-400 hover:text-white">← Home</Link>
      {!ready ? (
        <p className="text-sm text-slate-400">Loading…</p>
      ) : !institute ? (
        <p className="text-sm text-slate-400">This section is only for coaching institute students.</p>
      ) : (
        <>
          <BrandMark brand={institute} />
          <h1 className="text-xl font-black text-white">Institute Study Material</h1>
          {!active ? (
            <p className="text-sm text-amber-300">{expiredMessage(institute.name)}</p>
          ) : materials.length === 0 ? (
            <p className="text-sm text-slate-400">Nothing has been shared yet.</p>
          ) : (
            materials.map((m) => (
              <article key={m.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <h2 className="text-sm font-bold text-white">{m.title}</h2>
                {m.description && <p className="text-xs text-slate-400 whitespace-pre-wrap">{m.description}</p>}
                {m.url && <a href={m.url} target="_blank" rel="noopener noreferrer" className="inline-block text-xs font-bold text-amber-400">Open →</a>}
              </article>
            ))
          )}
        </>
      )}
    </main>
  );
}
