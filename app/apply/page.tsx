'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BATCH_PRESETS, INSTITUTE_PRICE_INR, MAX_APPLY_STUDENTS, MAX_BATCH_DAYS, MIN_BATCH_DAYS, downloadCsv,
} from '@/lib/institute';
import { brandVars, paletteFromImage } from '@/lib/theme';

const input = 'w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white outline-none focus:border-amber-500';
const button = 'w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black disabled:opacity-50';
const card = 'rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3';
const TOKEN_KEY = 'ssb_institute_manage';

const loadRazorpay = () =>
  new Promise<boolean>((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

export default function ApplyPage() {
  const [token, setToken] = useState('');
  const [form, setForm] = useState({ name: '', contactPerson: '', contactPhone: '', batchName: '', salesPartner: '', names: '' });
  const [students, setStudents] = useState(20);
  const [days, setDays] = useState(30);
  const [logo, setLogo] = useState<File | null>(null);
  const [colors, setColors] = useState({ primary: '#f59e0b', secondary: '#38bdf8' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const fromLink = window.location.hash.match(/manage=([a-f0-9]{48})/)?.[1];
    try {
      setToken(fromLink || localStorage.getItem(TOKEN_KEY) || '');
      if (fromLink) localStorage.setItem(TOKEN_KEY, fromLink);
    } catch {
      setToken(fromLink || '');
    }
  }, []);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const pickLogo = async (file: File | null) => {
    setLogo(file);
    if (file) setColors(await paletteFromImage(file));
  };

  const amount = (students || 0) * INSTITUTE_PRICE_INR;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logo) return setMessage('Upload your logo.');
    setBusy(true);
    setMessage('');
    try {
      if (!(await loadRazorpay())) throw new Error('Could not load Razorpay. Check your connection.');
      const body = new FormData();
      Object.entries({ ...form, ...colors, students: String(students), days: String(days) }).forEach(([k, v]) => body.append(k, v));
      body.append('logo', logo);
      const res = await fetch('/api/institute/apply', { method: 'POST', body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not submit. Try again.');

      const rzp = new (window as any).Razorpay({
        key: data.keyId,
        subscription_id: data.subscriptionId,
        name: form.name,
        description: `₹${data.amount} autopay every ${days} days`,
        prefill: { contact: form.contactPhone, name: form.contactPerson },
        theme: { color: colors.primary },
        modal: { ondismiss: () => setMessage('Payment cancelled. Press the button to try again.') },
        handler: async (r: any) => {
          try { localStorage.setItem(TOKEN_KEY, data.token); } catch {}
          window.history.replaceState(null, '', `/apply#manage=${data.token}`);
          await fetch('/api/institute/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: data.token, ...r }),
          }).catch(() => null);
          setToken(data.token);
        },
      });
      rzp.on('payment.failed', (r: any) => setMessage(r?.error?.description || 'Payment failed.'));
      rzp.open();
    } catch (err: any) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  const vars = brandVars(colors.primary, colors.secondary) as React.CSSProperties;

  return (
    <main className="max-w-lg mx-auto px-4 py-8 space-y-4">
      <Link href="/" className="text-xs font-bold text-slate-400 hover:text-white">← Home</Link>
      {token ? (
        <Manage token={token} onReset={() => { try { localStorage.removeItem(TOKEN_KEY); } catch {} window.history.replaceState(null, '', '/apply'); setToken(''); }} />
      ) : (
        <>
          <h1 className="text-2xl font-black text-white">Coaching institute, apply here</h1>
          <p className="text-sm text-slate-400">
            Your students get every SSB practice module under your name, logo and colours. ₹{INSTITUTE_PRICE_INR} per student per batch.
          </p>
          <form onSubmit={submit} className="space-y-4">
            <div className={card}>
              <input className={input} required minLength={3} placeholder="Institute name" value={form.name} onChange={set('name')} />
              <input className={input} required placeholder="Contact person" value={form.contactPerson} onChange={set('contactPerson')} />
              <input className={input} required type="tel" placeholder="Contact mobile number" value={form.contactPhone} onChange={set('contactPhone')} />
              <label className="block text-xs font-bold text-slate-300">
                Your logo (PNG, JPG or WebP)
                <input className={`${input} mt-1`} required type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => pickLogo(e.target.files?.[0] || null)} />
              </label>
              {logo && (
                <div style={vars} className="rounded-xl bg-slate-950 border border-slate-800 p-3 flex items-center justify-between">
                  <span className="text-sm font-black text-amber-400">{form.name || 'Your institute'}</span>
                  <span className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-black">Your colours</span>
                </div>
              )}
            </div>

            <div className={card}>
              <p className="text-xs font-bold text-slate-300">Batch length</p>
              <div className="flex flex-wrap gap-2">
                {BATCH_PRESETS.map((d) => (
                  <button key={d} type="button" onClick={() => setDays(d)} className={`px-4 py-2 rounded-lg text-xs font-bold ${days === d ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                    {d} days
                  </button>
                ))}
              </div>
              <label className="block text-xs text-slate-400">
                Or enter days
                <input className={`${input} mt-1`} type="number" required min={MIN_BATCH_DAYS} max={MAX_BATCH_DAYS} value={days || ''} onChange={(e) => setDays(Number(e.target.value))} />
              </label>
              <label className="block text-xs text-slate-400">
                Number of students
                <input className={`${input} mt-1`} type="number" required min={1} max={MAX_APPLY_STUDENTS} value={students || ''} onChange={(e) => setStudents(Number(e.target.value))} />
              </label>
              <input className={input} placeholder="Batch name (optional)" value={form.batchName} onChange={set('batchName')} />
              <textarea className={input} rows={4} placeholder={'Student names, one per line (optional)\nRahul Sharma\nPriya Singh, 9876543210'} value={form.names} onChange={set('names')} />
              <input className={input} placeholder="Who told you about us? (optional)" value={form.salesPartner} onChange={set('salesPartner')} />
            </div>

            <div className={card}>
              <p className="text-sm text-white">
                <b>{students || 0} students × ₹{INSTITUTE_PRICE_INR} = ₹{amount}</b> now, then automatically every {days} days.
              </p>
              <p className="text-[11px] text-slate-500">Autopay through Razorpay. You can stop it any time from your manage page.</p>
              <button className={button} disabled={busy}>{busy ? 'Please wait…' : `Pay ₹${amount} and start autopay`}</button>
              {message && <p role="alert" className="text-xs font-bold text-amber-300">{message}</p>}
            </div>
          </form>
        </>
      )}
    </main>
  );
}

function Manage({ token, onReset }: { token: string; onReset: () => void }) {
  const [data, setData] = useState<any>(null);
  const [creds, setCreds] = useState<{ name: string; loginId: string; password: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const load = async () => {
    const res = await fetch('/api/institute/credentials', { headers: { 'x-manage-token': token }, cache: 'no-store' });
    if (!res.ok) return setMessage('This manage link is not valid any more.');
    setData(await res.json());
  };
  useEffect(() => { load(); }, [token]);

  const post = async (url: string, batchId: string) => {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, batchId }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || 'Request failed');
    return d;
  };

  const issue = async (batchId: string) => {
    setBusy(true);
    setMessage('');
    try {
      let remaining = 1;
      while (remaining > 0) {
        const d = await post('/api/institute/credentials', batchId);
        setCreds((c) => [...c, ...d.credentials]);
        remaining = d.credentials.length ? d.remaining : 0;
      }
      await load();
    } catch (e: any) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  };

  const stop = async (batchId: string) => {
    if (!confirm('Stop autopay? Students keep access until the paid batch ends.')) return;
    try {
      await post('/api/institute/cancel', batchId);
      await load();
    } catch (e: any) {
      setMessage(e.message);
    }
  };

  const link = (path: string) => `${window.location.origin}${path}`;
  const live = data?.batches.some((b: any) => b.is_live);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black text-white">{data?.name || 'Your portal'}</h1>
      {message && <p role="alert" className="text-xs font-bold text-amber-300">{message}</p>}
      {data && !live && (
        <div className={card}>
          <p className="text-sm text-white">Waiting for the payment to be confirmed.</p>
          <button className={button} onClick={load}>Check again</button>
          <button className="w-full text-xs text-slate-400" onClick={onReset}>I did not pay. Fill the form again</button>
        </div>
      )}
      {live && (
        <div className={card}>
          <p className="text-xs font-bold text-slate-400">Your unique student link</p>
          <p className="break-all text-sm font-bold text-amber-400">{link(`/academy/${data.slug}`)}</p>
          <p className="text-xs font-bold text-slate-400">Keep this private link to manage your portal</p>
          <p className="break-all text-[11px] text-slate-300 select-all">{link(`/apply#manage=${token}`)}</p>
        </div>
      )}
      {data?.batches.filter((b: any) => b.is_live).map((b: any) => (
        <div key={b.id} className={card}>
          <p className="text-sm font-black text-white">{b.batch_name}</p>
          <p className="text-xs text-slate-400">{b.start_date} to {b.end_date} • {b.seats}/{b.student_limit} seats • autopay {b.autopay_status || 'off'}</p>
          <p className="text-xs text-slate-400">Invite link for new students:</p>
          <p className="break-all text-xs text-slate-300 select-all">{link(`/academy/${data.slug}?join=${b.invite_code}`)}</p>
          {b.pendingIds > 0 && (
            <button className={button} disabled={busy} onClick={() => issue(b.id)}>
              {busy ? 'Creating…' : `Create ${b.pendingIds} student IDs and passwords`}
            </button>
          )}
          {b.autopay_status === 'active' && <button className="text-xs text-slate-400 underline" onClick={() => stop(b.id)}>Stop autopay</button>}
        </div>
      ))}
      {creds.length > 0 && (
        <div className={card}>
          <p className="text-sm font-bold text-white">Download now. Passwords are shown only once.</p>
          <button className={button} onClick={() => downloadCsv(`${data.slug}-logins.csv`, [['Name', 'Login ID', 'Password'], ...creds.map((c) => [c.name, c.loginId, c.password])])}>
            Download {creds.length} logins (CSV)
          </button>
          <div className="max-h-64 overflow-auto font-mono text-[11px] text-slate-300">
            {creds.map((c) => <p key={c.loginId}>{c.loginId} • {c.password} • {c.name}</p>)}
          </div>
        </div>
      )}
    </div>
  );
}
