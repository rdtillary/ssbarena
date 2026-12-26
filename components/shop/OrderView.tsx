'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getTee, inr, teeImage, TEE_PRICE_INR, type CartLine, type Stage } from '@/lib/shop';
import { ReviewBox, type MyReview } from './ReviewBox';

export const STAGE_TEXT: Record<Stage, { title: string; body: string }> = {
  unpaid: { title: 'Payment not confirmed yet', body: 'If you have paid, this updates by itself within a few minutes. You do not need to pay again.' },
  confirmed: { title: 'Order confirmed', body: 'We have your order. It goes to the printer next.' },
  printing: { title: 'Being printed', body: 'Your order is at the printer. This usually takes 2 to 3 days.' },
  shipped: { title: 'On the way', body: 'The courier has your parcel.' },
  delivered: { title: 'Delivered', body: 'Something wrong with it? Tell us within 5 days, and keep the packaging and an opening video if you made one.' },
  problem: { title: 'Delivery problem', body: 'The courier reported a problem. We have been told and will contact you on your mobile number.' },
  cancelled: { title: 'Cancelled', body: 'This order was cancelled. Refunds reach your original payment method in 5 to 7 working days.' },
};

const STEPS: Stage[] = ['confirmed', 'printing', 'shipped', 'delivered'];

type Order = {
  orderNo: string; items: CartLine[]; total: number; stage: Stage; at: string; subtotal: number; delivery: number; paymentId: string | null;
  name: string; address: string; city: string; state: string; pincode: string; courier: string | null; awb: string | null; trackingLink: string | null; helpAsked: boolean; review?: MyReview;
};

export function OrderView({ orderNo }: { orderNo: string }) {
  const [o, setO] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const [key, setKey] = useState('');
  const [fresh, setFresh] = useState(false);
  const [help, setHelp] = useState('');
  const [helpNote, setHelpNote] = useState('');

  const load = useCallback(async (k: string) => {
    const r = await fetch(`/api/shop/orders?no=${encodeURIComponent(orderNo)}&k=${encodeURIComponent(k)}`, { cache: 'no-store' }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!r?.ok || !d) return setError(d?.error || 'Could not load the order. Please refresh.');
    setO(d.order);
  }, [orderNo]);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setKey(q.get('k') || '');
    setFresh(q.get('new') === '1');
    load(q.get('k') || '');
  }, [load]);

  const sendHelp = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch('/api/shop/help', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderNo, key, message: help }) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    setHelpNote(r?.ok ? 'Sent. We will contact you on your mobile number.' : d?.error || 'Could not send it. Please try again.');
    if (r?.ok) setHelp('');
  };

  if (error || !o) {
    return (
      <main className="mx-auto max-w-md space-y-4 px-4 py-24 text-center text-neutral-600">
        <p>{error || 'Loading your order…'}</p>
        {error && <Link href="/shop/orders" className="font-bold text-neutral-950 underline underline-offset-2">Find an order</Link>}
      </main>
    );
  }

  const at = STEPS.indexOf(o.stage);
  return (
    <main className="mx-auto max-w-xl px-4 pb-16 pt-8 text-sm text-neutral-700">
      <p className="text-neutral-600">Order <b className="select-all text-neutral-950">{o.orderNo.toUpperCase()}</b></p>
      <h1 className="mt-1 text-2xl font-black text-neutral-950">{fresh && o.stage === 'confirmed' ? 'Thank you. Order confirmed' : STAGE_TEXT[o.stage].title}</h1>
      <p className="mt-1">{STAGE_TEXT[o.stage].body}</p>
      {fresh && <p className="mt-3 rounded-md border border-neutral-300 p-3">Save this page, or note the order number. With it and your mobile number you can track the order any time under <Link href="/shop/orders" className="font-bold text-neutral-950 underline underline-offset-2">Orders</Link>.</p>}

      {at >= 0 && (
        <ol className="mt-6 grid grid-cols-4 gap-1.5">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === at ? 'step' : undefined} className={`border-t-4 pt-2 text-xs font-semibold ${i <= at ? 'border-emerald-600 text-neutral-950' : 'border-neutral-300 text-neutral-500'}`}>
              {{ confirmed: 'Confirmed', printing: 'Printing', shipped: 'On the way', delivered: 'Delivered' }[s as 'confirmed']}
            </li>
          ))}
        </ol>
      )}

      {o.stage === 'delivered' && o.review !== undefined && <ReviewBox orderNo={o.orderNo} orderKey={key} items={o.items} mine={o.review} />}

      {o.awb && (
        <p className="mt-5">
          {o.courier || 'Courier'}, tracking number <b className="select-all text-neutral-950">{o.awb}</b>
          {o.trackingLink && <> · <a href={o.trackingLink} target="_blank" rel="noopener noreferrer" className="font-bold text-neutral-950 underline underline-offset-2">Track parcel</a></>}
        </p>
      )}

      <ul className="mt-6 divide-y divide-neutral-200 border-y border-neutral-200">
        {o.items.map((l) => (
          <li key={`${l.slug}${l.size}`} className="flex items-center gap-4 py-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={teeImage(l.slug, 'front', true)} alt="" width={600} height={600} className="h-16 w-16 rounded-md object-cover" />
            <div className="flex-1"><p className="font-bold text-neutral-950">{getTee(l.slug)?.name || l.slug}</p><p className="text-neutral-600">Size {l.size}, quantity {l.qty}</p></div>
            <p>{o.total ? inr(l.qty * TEE_PRICE_INR) : 'Free'}</p>
          </li>
        ))}
      </ul>
      <dl className="mt-4 space-y-1.5">
        <div className="flex justify-between"><dt>Delivery</dt><dd>{o.total ? inr(o.delivery) : 'Free'}</dd></div>
        <div className="flex justify-between text-base font-black text-neutral-950"><dt>Total</dt><dd>{inr(o.total)}</dd></div>
      </dl>
      <h2 className="mt-6 font-bold text-neutral-950">Delivering to</h2>
      <p className="mt-1">{o.name}<br />{o.address}<br />{o.city}, {o.state} {o.pincode}</p>
      {o.paymentId && <p className="mt-3 text-xs text-neutral-500">Payment {o.paymentId}</p>}

      <form onSubmit={sendHelp} className="mt-8 border-t border-neutral-200 pt-6">
        <label className="block font-bold text-neutral-950">
          Need help with this order?
          <textarea value={help} onChange={(e) => setHelp(e.target.value)} rows={3} maxLength={1000} placeholder="Wrong address, damaged shirt, late parcel…" className="mt-2 w-full rounded-md border border-neutral-300 bg-white p-3 text-base font-normal text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none" />
        </label>
        <button disabled={help.trim().length < 5} className="mt-2 h-11 rounded-md border border-neutral-300 px-5 font-bold text-neutral-950 hover:border-neutral-950 disabled:opacity-40">Send</button>
        {(helpNote || o.helpAsked) && <p role="status" className="mt-2">{helpNote || 'We have your earlier message.'}</p>}
      </form>
    </main>
  );
}
