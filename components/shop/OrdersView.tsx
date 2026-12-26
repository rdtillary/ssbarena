'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getTee, inr, teeImage, type CartLine, type Stage } from '@/lib/shop';
import { STAGE_TEXT } from './OrderView';

type Brief = { orderNo: string; key: string; items: CartLine[]; total: number; stage: Stage; at: string };

export function OrdersView() {
  const router = useRouter();
  const [data, setData] = useState<{ orders: Brief[]; signedIn: boolean } | null>(null);
  const [no, setNo] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [justPaid, setJustPaid] = useState('');

  useEffect(() => {
    const paid = new URLSearchParams(window.location.search).get('paid') || '';
    if (/^ssb[a-z0-9]{9}$/.test(paid)) {
      setJustPaid(paid);
      setNo(paid.toUpperCase());
    }
    fetch('/api/shop/orders', { cache: 'no-store' }).then((r) => r.json()).then((d) => setData({ orders: d.orders || [], signedIn: Boolean(d.signedIn) })).catch(() => setData({ orders: [], signedIn: false }));
  }, []);

  const find = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const r = await fetch('/api/shop/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderNo: no, phone }) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!r?.ok || !d) return setError(d?.error || 'Could not check. Please try again.');
    router.push(`/shop/order/${d.orderNo}?k=${d.key}`);
  };

  const input = 'mt-1 h-12 w-full rounded-md border border-neutral-300 bg-white px-3 text-base text-neutral-950 focus:border-neutral-950 focus:outline-none';
  return (
    <main className="mx-auto max-w-xl px-4 pb-16 pt-8">
      <h1 className="text-2xl font-black text-neutral-950">Your orders</h1>
      {justPaid && (
        <p className="mt-4 rounded-md border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
          Your payment went through. Order number <b className="select-all">{justPaid.toUpperCase()}</b>. It can take a few minutes to show here.
        </p>
      )}
      {data?.orders.length ? (
        <ul className="mt-4 divide-y divide-neutral-200">
          {data.orders.map((o) => (
            <li key={o.orderNo}>
              <Link href={`/shop/order/${o.orderNo}?k=${o.key}`} className="flex items-center gap-4 py-4 hover:bg-neutral-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={teeImage(o.items[0].slug, 'front', true)} alt="" width={600} height={600} className="h-16 w-16 rounded-md object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-neutral-950">{o.items.map((i) => getTee(i.slug)?.name).join(', ')}</p>
                  <p className="text-sm text-neutral-600">{STAGE_TEXT[o.stage].title}</p>
                </div>
                <p className="text-sm font-semibold text-neutral-700">{inr(o.total)}</p>
              </Link>
            </li>
          ))}
        </ul>
      ) : data?.signedIn ? (
        <p className="mt-4 text-sm text-neutral-600">No T-shirt orders on this account yet.</p>
      ) : null}
      <form onSubmit={find} className="mt-8 space-y-4">
        <h2 className="font-bold text-neutral-950">Find an order</h2>
        <label className="block text-sm font-semibold text-neutral-700">Order number<input value={no} onChange={(e) => setNo(e.target.value)} autoCapitalize="characters" autoComplete="off" placeholder="SSB…" className={input} /></label>
        <label className="block text-sm font-semibold text-neutral-700">Mobile number used for the order<input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel-national" className={input} /></label>
        {error && <p role="alert" className="text-sm font-bold text-red-700">{error}</p>}
        <button className="h-12 w-full rounded-md border border-neutral-300 text-sm font-bold text-neutral-950 hover:border-neutral-950">Find order</button>
      </form>
    </main>
  );
}
