'use client';

import { useEffect, useState } from 'react';

type Collab = { id: number; name: string; brand: string; contact: string; link: string | null; kind: string; budget: string | null; message: string; created_at: string };

export default function CollabsPage() {
  const [list, setList] = useState<Collab[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/admin/collabs', { cache: 'no-store' })
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error((await r.json().catch(() => ({}))).error || 'Could not load'))))
      .then((d) => setList(d.requests))
      .catch((e) => setError(e.message));
  }, []);

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-8 text-sm text-slate-300">
      <h1 className="text-xl font-black text-white">Collaborations</h1>
      <p>Everyone who filled in the form at /collaborate, newest first.</p>
      {error && <p className="font-bold text-red-400">{error}</p>}
      {!list && !error && <p>Loading…</p>}
      {list?.length === 0 && <p>No requests yet.</p>}
      {list?.map((c) => (
        <div key={c.id} className="space-y-1 break-words rounded-xl border border-white/10 bg-white/5 p-4">
          <p className="font-black text-white">{c.brand}</p>
          <p className="text-xs text-slate-400">{new Date(c.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} • {c.kind}{c.budget ? ` • Budget: ${c.budget}` : ''}</p>
          <p>{c.name}: <b className="select-all text-amber-400">{c.contact}</b></p>
          {c.link && <p>{c.link}</p>}
          <p className="whitespace-pre-wrap text-slate-200">{c.message}</p>
        </div>
      ))}
    </main>
  );
}
