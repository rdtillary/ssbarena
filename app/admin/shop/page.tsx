'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { SIZES, inr, stageOf } from '@/lib/shop';
import type { ShopOrder, ShopSettings } from '@/lib/shop-server';
import { getTee } from '@/lib/shop';

type AdminReview = { id: string; order_no: string; tee: string; name: string; stars: number; body: string; hidden: boolean };
type Data = { keys: { qikink: boolean; razorpay: boolean; webhook: boolean }; settings: ShopSettings | null; ready?: boolean; canSell?: boolean; orders: ShopOrder[]; reviews?: AdminReview[] | null };

const box = 'rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3';
const btn = 'rounded-lg bg-amber-500 px-4 py-2 text-xs font-black text-slate-950 disabled:opacity-40';
const plain = 'rounded-lg border border-slate-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40';
const input = 'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white';

export default function AdminShopPage() {
  const [d, setD] = useState<Data | null>(null);
  const [form, setForm] = useState<ShopSettings | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/shop', { cache: 'no-store' }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (!r?.ok || !j) return setNote({ ok: false, text: j?.error || 'Could not load the shop.' });
    setD(j);
    setForm(j.settings);
  }, []);
  useEffect(() => void load(), [load]);

  const act = async (body: Record<string, unknown>) => {
    setBusy(true);
    setNote(null);
    const r = await fetch('/api/admin/shop', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    const j = await r?.json().catch(() => null);
    setNote({ ok: Boolean(r?.ok), text: j?.message || j?.error || 'Something went wrong.' });
    await load();
    setBusy(false);
  };

  if (!d) return <p className="text-sm text-slate-400">{note?.text || 'Loading…'}</p>;
  const skusOk = Boolean(d.settings && SIZES.every((z) => d.settings!.skus[z]));
  const changed = JSON.stringify(form) !== JSON.stringify(d.settings);
  const steps: [boolean, string][] = [
    [Boolean(d.settings), 'Shop SQL run in Supabase'],
    [d.keys.razorpay, 'Razorpay keys (the ones the site already uses)'],
    [d.keys.qikink, 'Qikink keys in Render: QIKINK_CLIENT_ID and QIKINK_CLIENT_SECRET'],
    [skusOk, 'The five black T-shirt SKUs saved below'],
    [d.settings?.mode === 'live', 'Switched to Live below'],
  ];

  return (
    <div className="space-y-5 text-sm text-slate-300">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-black text-white">T-shirt shop</h1>
        <div className="flex items-center gap-3">
          <span className={`font-bold ${d.settings?.open && d.canSell ? 'text-emerald-400' : 'text-slate-400'}`}>{d.settings?.open && d.canSell ? 'Open' : 'Closed'}</span>
          {d.settings && <button type="button" disabled={busy || changed || (!d.settings.open && !d.canSell)} onClick={() => act({ action: 'open', open: !d.settings!.open })} className={d.settings.open ? plain : btn}>{d.settings.open ? 'Close the shop' : 'Open the shop'}</button>}
        </div>
      </div>
      {note && <p role="status" className={`font-bold ${note.ok ? 'text-emerald-400' : 'text-red-400'}`}>{note.text}</p>}

      <section className={box}>
        <h2 className="font-black text-white">Connection</h2>
        <ul className="space-y-1.5">
          {steps.map(([ok, text]) => <li key={text} className={ok ? 'text-slate-400' : 'font-semibold text-white'}>{ok ? '✓' : '○'} {text}</li>)}
        </ul>
        {d.settings?.open && !d.ready && <p className="font-semibold text-amber-300">Buyers can order and pay now. Paid orders wait below and go to Qikink by themselves once the Live secret is in Render and Live is saved here.</p>}
        {d.ready && !d.settings?.open && <p>Everything is connected. Only you can buy until you open the shop, so order a sample for yourself first.</p>}
      </section>

      {form && (
        <section className={box}>
          <h2 className="font-black text-white">Qikink settings</h2>
          <p>Copy each SKU from Qikink: Products, Qikink Product Lists, Standard Crew T-Shirt (US21), black.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {SIZES.map((z) => (
              <label key={z} className="text-xs font-bold text-slate-400">SKU for {z}
                <input value={form.skus[z] || ''} onChange={(e) => setForm({ ...form, skus: { ...form.skus, [z]: e.target.value } })} autoCapitalize="off" autoCorrect="off" spellCheck={false} className={input} />
              </label>
            ))}
          </div>
          <p className="text-xs text-slate-400">Buyers pay ₹47 to ₹55 delivery per 500 g (up to two T-shirts), picked once for each buyer. Qikink charges ₹50 by surface and about ₹64 by air, GST included.</p>
          <div className="flex flex-wrap items-center gap-2">
            {(['sandbox', 'live'] as const).map((m) => (
              <button key={m} type="button" aria-pressed={form.mode === m} onClick={() => setForm({ ...form, mode: m })} className={form.mode === m ? 'rounded-lg bg-white px-3 py-2 text-xs font-black text-slate-950' : plain}>{m === 'live' ? 'Live (real orders)' : 'Sandbox (practice)'}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={busy || !changed} onClick={() => act({ action: 'save', ...form })} className={btn}>Save</button>
            <button type="button" disabled={busy || changed} onClick={() => act({ action: 'test' })} className={plain}>Test Qikink</button>
          </div>
        </section>
      )}

      <section className={box}>
        <h2 className="font-black text-white">Reviews{d.reviews ? ` (${d.reviews.length})` : ''}</h2>
        {!d.reviews ? <p>Run the reviews SQL in Supabase to turn on reviews.</p> : <p className="text-xs text-slate-400">Buyers write these on their order page after delivery. Hide only spam or abuse, not low stars.</p>}
        {d.reviews?.map((r) => (
          <div key={r.id} className="flex items-start justify-between gap-3 border-t border-slate-800 pt-3">
            <p className={`min-w-0 break-words ${r.hidden ? 'text-slate-500 line-through' : ''}`}><b className="text-white">{r.stars}/5 {r.name}</b>, {getTee(r.tee)?.name || r.tee}, {r.order_no.toUpperCase()}<br />{r.body}</p>
            <button type="button" disabled={busy} onClick={() => act({ action: 'review', id: r.id, hidden: !r.hidden })} className={plain}>{r.hidden ? 'Show' : 'Hide'}</button>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-black text-white">Orders ({d.orders.length})</h2>
        {!d.orders.length && <p className="text-slate-400">No paid orders yet.</p>}
        {d.orders.map((o) => (
          <article key={o.order_no} className={box}>
            <div className="flex flex-wrap justify-between gap-2">
              <p className="font-black text-white"><span className="select-all">{o.order_no.toUpperCase()}</span> · {o.total_inr ? inr(o.total_inr) : 'Free with Lifetime'}</p>
              <p className="font-bold text-amber-400">{stageOf(o)}{o.qikink_status ? ` · Qikink: ${o.qikink_status}` : ''}</p>
            </div>
            <p>{o.items.map((i) => `${i.qty} × ${getTee(i.slug)?.name || i.slug} (${i.size})`).join(', ')}</p>
            <p className="break-words text-slate-400">{o.name}, <span className="select-all">{o.phone}</span>, {o.email}<br />{o.address}, {o.city}, {o.state} {o.pincode}</p>
            <p className="text-xs text-slate-500">{new Date(o.paid_at || o.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} · {o.razorpay_payment_id}{o.qikink_order_id ? ` · Qikink order ${o.qikink_order_id}` : ''}{o.awb ? ` · ${o.courier || 'Courier'} ${o.awb}` : ''}</p>
            {o.help_message && <p className="rounded-lg bg-amber-500/10 p-3 text-amber-200"><b>Buyer says:</b> {o.help_message}</p>}
            {o.qikink_error && o.qikink_state !== 'sent' && <p className="font-bold text-red-400">Not sent to Qikink: {o.qikink_error}</p>}
            {o.status === 'paid' && (
              <div className="flex flex-wrap gap-2">
                {(o.qikink_state === 'waiting' || o.qikink_state === 'error') && <button type="button" disabled={busy} onClick={() => act({ action: 'resend', orderNo: o.order_no })} className={btn}>Send again</button>}
                <button type="button" disabled={busy} onClick={() => act({ action: 'status', orderNo: o.order_no, status: 'cancelled' })} className={plain}>Mark cancelled</button>
              </div>
            )}
          </article>
        ))}
        <p className="text-xs text-slate-500">Marking an order cancelled only changes it here. Refund it in Razorpay, and cancel it in Qikink if it was already sent.</p>
      </section>
    </div>
  );
}
