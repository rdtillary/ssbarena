'use client';

import { useEffect, useState } from 'react';
import { razorpayAppOptions } from '@/lib/play-app';
import { utmNotes } from '@/lib/utm';

const loadRazorpay = () =>
  new Promise<boolean>((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

const openGuide = (token: string) => {
  window.location.href = `${window.location.pathname}?k=${encodeURIComponent(token)}`;
};

export function BuyGuideButton({ label, className = '' }: { label: string; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const buy = async () => {
    setBusy(true);
    setMsg('');
    try {
      if (!(await loadRazorpay())) throw new Error('Could not load Razorpay. Check your internet and try again.');
      const res = await fetch('/api/nda2-guide/order', { method: 'POST' });
      const order = await res.json();
      if (!res.ok) throw new Error(order.error || 'Could not start the payment');
      const checkout = new (window as any).Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        ...razorpayAppOptions(),
        name: 'SSB Arena',
        description: 'NDA 2 2027 · 280-Day Plan for Class 11',
        theme: { color: '#F59E0B' },
        notes: utmNotes(),
        modal: { ondismiss: () => setBusy(false) },
        handler: async (response: any) => {
          setMsg('Payment received. Next, sign in to get your plan…');
          const v = await fetch('/api/nda2-guide/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(response),
          });
          const data = await v.json().catch(() => ({}));
          if (v.ok && data.token) return openGuide(data.token);
          setMsg(`Payment received but not confirmed yet. Use “Already bought?” below with your payment ID ${response.razorpay_payment_id}, or contact us.`);
          setBusy(false);
        },
      });
      checkout.open();
    } catch (e: any) {
      setMsg(e.message || 'Could not start the payment');
      setBusy(false);
    }
  };

  return (
    <div>
      <button
        onClick={buy}
        disabled={busy}
        className={`w-full rounded-2xl bg-amber-500 px-6 py-4 text-lg font-black text-slate-950 shadow-lg shadow-amber-500/30 transition hover:bg-amber-400 disabled:opacity-60 ${className}`}
      >
        {busy ? 'Opening payment…' : label}
      </button>
      {msg && <p className="mt-2 text-sm text-amber-300" role="status">{msg}</p>}
    </div>
  );
}

export function RestoreGuide() {
  const [open, setOpen] = useState(false);
  const [id, setId] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const restore = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    const res = await fetch('/api/nda2-guide/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId: id }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.token) return openGuide(data.token);
    setMsg(data.error || 'Could not find that payment.');
    setBusy(false);
  };

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-sm text-slate-400 underline hover:text-amber-400">
        Already bought? Open it on this device
      </button>
    );
  }
  return (
    <form onSubmit={restore} className="mx-auto max-w-md space-y-2 text-left">
      <label className="block text-sm text-slate-300">
        Payment ID from your Razorpay receipt (starts with <b>pay_</b>)
        <input
          value={id}
          onChange={(e) => setId(e.target.value)}
          placeholder="pay_XXXXXXXXXXXXXX"
          className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
      </label>
      <button disabled={busy} className="w-full rounded-xl bg-slate-200 px-4 py-2 font-bold text-slate-900 disabled:opacity-60">
        {busy ? 'Checking…' : 'Unlock my guide'}
      </button>
      {msg && <p className="text-sm text-red-400">{msg}</p>}
    </form>
  );
}

/** Drops ?k= from the address bar once the guide is open, so the link isn't copied around. */
export function CleanUrl() {
  useEffect(() => {
    if (window.location.search.includes('k=')) window.history.replaceState(null, '', window.location.pathname);
  }, []);
  return null;
}
