'use client';

import { useState } from 'react';
import { COLLAB_KINDS } from '@/lib/collab';

const input = 'mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500';
const label = 'block text-xs font-bold text-slate-300';

export function CollabForm() {
  const [form, setForm] = useState({ name: '', brand: '', contact: '', link: '', kind: COLLAB_KINDS[0], budget: '', message: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const source = new URLSearchParams(window.location.search).get('utm_medium') || '';
      const res = await fetch('/api/collab', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, source }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send it. Please try again.');
      setSent(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div role="status" className="space-y-1 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 text-sm text-slate-200">
        <p className="text-base font-black text-white">Got it, thank you.</p>
        <p>We will contact you at {form.contact}.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <label className={label}>Your name<input className={input} required maxLength={80} autoComplete="name" value={form.name} onChange={set('name')} /></label>
      <label className={label}>Brand, institute or page name<input className={input} required maxLength={100} value={form.brand} onChange={set('brand')} /></label>
      <label className={label}>WhatsApp number or email<input className={input} required minLength={6} maxLength={120} value={form.contact} onChange={set('contact')} /></label>
      <label className={label}>Website or Instagram (optional)<input className={input} maxLength={200} value={form.link} onChange={set('link')} /></label>
      <label className={label}>
        What do you have in mind?
        <select className={input} value={form.kind} onChange={set('kind')}>{COLLAB_KINDS.map((k) => <option key={k}>{k}</option>)}</select>
      </label>
      <label className={label}>Budget (optional)<input className={input} maxLength={60} value={form.budget} onChange={set('budget')} /></label>
      <label className={label}>Your idea<textarea className={input} required minLength={10} maxLength={1000} rows={5} value={form.message} onChange={set('message')} /></label>
      {/* Hidden from people; only bots fill it in. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={set('website')} />
      {error && <p role="alert" className="text-sm font-bold text-red-400">{error}</p>}
      <button type="submit" disabled={busy} className="w-full rounded-xl bg-amber-500 py-3 text-sm font-black text-slate-950 hover:bg-amber-400 disabled:opacity-50">{busy ? 'Sending…' : 'Send'}</button>
      <p className="text-xs text-slate-400">We use these details only to reply to you.</p>
    </form>
  );
}
