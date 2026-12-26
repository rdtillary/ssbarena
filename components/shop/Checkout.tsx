'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Minus, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { isPhoneLogin } from '@/lib/login-id';
import { razorpayAppOptions } from '@/lib/play-app';
import { utmNotes } from '@/lib/utm';
import { MAX_PER_ORDER, STATES, TEE_PRICE_INR, checkAddress, deliveryInr, getTee, inr, subtotalInr, teeImage, type Address } from '@/lib/shop';
import { useBag } from './cart';

const SAVED = 'ssb_shop_address';
const EMPTY: Address = { name: '', phone: '', email: '', address: '', city: '', state: '', pincode: '' };

const loadRazorpay = () =>
  new Promise<boolean>((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

const input = 'mt-1 h-12 w-full rounded-md border border-slate-600 bg-slate-950 px-3 text-base text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none aria-[invalid=true]:border-red-400';

export function Checkout() {
  const { lines, count, ready, config, setQty, clear } = useBag();
  const router = useRouter();
  const [a, setA] = useState<Address>(EMPTY);
  const [bad, setBad] = useState<{ field?: keyof Address; error: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let saved: Partial<Address> = {};
    try {
      saved = JSON.parse(localStorage.getItem(SAVED) || '{}') || {};
    } catch {}
    setA((x) => ({ ...x, ...saved }));
    // Signed-in buyers: fill in the email or phone they signed up with.
    createClient().auth.getUser().then(({ data }) => {
      const email = data.user?.email;
      if (!email) return;
      setA((x) => (isPhoneLogin(email) ? { ...x, phone: x.phone || email.split('@')[0].slice(-10) } : { ...x, email: x.email || email }));
    });
  }, []);

  if (paid) return <Centre title="Payment received"><p>Opening your order…</p></Centre>;
  if (!ready) return <Centre title="Your bag"><p>Loading…</p></Centre>;
  if (!count) {
    return (
      <Centre title="Your bag is empty">
        <Link href="/shop" className="inline-flex h-12 items-center rounded-md bg-amber-500 px-6 text-sm font-black text-slate-950 hover:bg-amber-400">See the T-shirts</Link>
      </Centre>
    );
  }

  const subtotal = subtotalInr(lines);
  const delivery = config ? deliveryInr(lines, config.deliveryInr) : 0;
  const total = subtotal + delivery;
  const tooMany = count > MAX_PER_ORDER;

  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const checked = checkAddress(a);
    if ('error' in checked) {
      setBad(checked);
      (form.current?.elements.namedItem(checked.field) as HTMLElement | null)?.focus();
      return;
    }
    setBad(null);
    setBusy(true);
    try {
      localStorage.setItem(SAVED, JSON.stringify(checked.ok));
    } catch {}
    try {
      if (!(await loadRazorpay())) throw new Error('The payment window could not load. Check your connection and try again.');
      const res = await fetch('/api/shop/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lines, address: checked.ok, total, utm: utmNotes() }),
      });
      const order = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(order.error || 'Could not start the payment. Please try again.'), { field: order.field });
      new (window as any).Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'SSB Arena',
        description: `${count} T-shirt${count === 1 ? '' : 's'}`,
        prefill: { name: checked.ok.name, email: checked.ok.email, contact: `+91${checked.ok.phone}` },
        theme: { color: '#F59E0B' },
        ...razorpayAppOptions(),
        modal: { ondismiss: () => setBusy(false) },
        handler: async (r: any) => {
          setPaid(true);
          clear();
          const v = await fetch('/api/shop/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(r) }).catch(() => null);
          const d = await v?.json().catch(() => null);
          // If this failed the money is safe: Razorpay's own message to the server confirms the order.
          router.replace(d?.key ? `/shop/order/${d.orderNo}?k=${d.key}&new=1` : `/shop/orders?paid=${order.orderNo}`);
        },
      }).open();
    } catch (err: any) {
      setBad({ error: err.message, field: err.field });
      setBusy(false);
    }
  };

  const change = (k: keyof Address, value: string) => {
    setA((x) => ({ ...x, [k]: value }));
    if (bad?.field === k) setBad(null);
  };

  const field = (k: keyof Address, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, wide = false) => (
    <label className={`block text-sm font-semibold text-slate-200 ${wide ? 'sm:col-span-2' : ''}`}>
      {label}
      <input name={k} value={a[k]} onChange={(e) => change(k, e.target.value)} aria-invalid={bad?.field === k} aria-describedby={bad?.field === k ? 'shop-error' : undefined} className={input} {...props} />
      {bad?.field === k && <span id="shop-error" className="mt-1 block text-xs font-bold text-red-400">{bad.error}</span>}
    </label>
  );

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-8 md:grid md:grid-cols-[1.15fr_1fr] md:gap-12">
      <section aria-labelledby="bag" className="md:order-last">
        <h1 id="bag" className="text-2xl font-black text-white">Your bag</h1>
        <ul className="mt-4 divide-y divide-slate-800">
          {lines.map((l) => {
            const t = getTee(l.slug)!;
            return (
              <li key={`${l.slug}${l.size}`} className="flex gap-4 py-4">
                <Link href={`/shop/${l.slug}`} className="shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={teeImage(l.slug, 'front', true)} alt="" width={600} height={600} className="h-20 w-20 rounded-md object-cover" />
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-white">{t.name}</p>
                  <p className="text-sm text-slate-400">Size {l.size}</p>
                  <div className="mt-1 flex items-center justify-between">
                    <div className="-ml-3 flex items-center text-white">
                      <button type="button" aria-label={`One less ${t.name}, size ${l.size}`} onClick={() => setQty(l.slug, l.size, l.qty - 1)} className="p-3 text-slate-400 hover:text-white"><Minus className="h-4 w-4" /></button>
                      <span className="w-5 text-center text-sm font-bold">{l.qty}</span>
                      <button type="button" aria-label={`One more ${t.name}, size ${l.size}`} disabled={count >= MAX_PER_ORDER} onClick={() => setQty(l.slug, l.size, l.qty + 1)} className="p-3 text-slate-400 hover:text-white disabled:opacity-30"><Plus className="h-4 w-4" /></button>
                    </div>
                    <p className="font-semibold text-slate-200">{inr(l.qty * TEE_PRICE_INR)}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <dl className="space-y-2 border-t border-slate-800 pt-4 text-sm text-slate-300">
          <div className="flex justify-between"><dt>T-shirts</dt><dd>{inr(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Delivery</dt><dd>{config ? inr(delivery) : '…'}</dd></div>
          <div className="flex justify-between border-t border-slate-800 pt-3 text-lg font-black text-white"><dt>Total</dt><dd>{config ? inr(total) : '…'}</dd></div>
        </dl>
        {tooMany && <p className="mt-3 text-sm font-bold text-red-400">You can order up to {MAX_PER_ORDER} T-shirts at a time.</p>}
      </section>

      <form ref={form} onSubmit={pay} noValidate className="mt-10 md:mt-0">
        <h2 className="text-2xl font-black text-white">Delivery address</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {field('name', 'Full name', { autoComplete: 'name', maxLength: 60 }, true)}
          {field('phone', 'Mobile number', { autoComplete: 'tel-national', inputMode: 'tel', maxLength: 16, placeholder: '10 digits' })}
          {field('email', 'Email', { type: 'email', autoComplete: 'email', maxLength: 100 })}
          {field('address', 'House number, street and area', { autoComplete: 'street-address', maxLength: 90 }, true)}
          {field('pincode', 'PIN code', { autoComplete: 'postal-code', inputMode: 'numeric', maxLength: 7 })}
          {field('city', 'City or town', { autoComplete: 'address-level2', maxLength: 40 })}
          <label className="block text-sm font-semibold text-slate-200 sm:col-span-2">
            State
            <select name="state" value={a.state} onChange={(e) => change('state', e.target.value)} autoComplete="address-level1" aria-invalid={bad?.field === 'state'} className={input}>
              <option value="">Choose your state</option>
              {STATES.map((s) => <option key={s}>{s}</option>)}
            </select>
            {bad?.field === 'state' && <span className="mt-1 block text-xs font-bold text-red-400">{bad.error}</span>}
          </label>
        </div>
        {bad && !bad.field && <p role="alert" className="mt-4 text-sm font-bold text-red-400">{bad.error}</p>}
        <button type="submit" disabled={busy || !config?.canBuy || tooMany} className="mt-6 h-14 w-full rounded-md bg-amber-500 text-base font-black text-slate-950 hover:bg-amber-400 disabled:opacity-50">
          {config && !config.canBuy ? 'Orders open soon' : busy ? 'Opening payment…' : config ? `Pay ${inr(total)}` : 'Loading…'}
        </button>
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          Pay by UPI, card or net banking through Razorpay. Cash on delivery is not available. Your address is shared with our printer and courier only to deliver this order.
          Each shirt is printed for you, so check the size: we replace faulty shirts, not wrong sizes. <Link href="/refund-policy#tshirts" className="underline hover:text-white">Returns policy</Link>
        </p>
      </form>
    </main>
  );
}

function Centre({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-md space-y-5 px-4 py-24 text-center text-slate-400">
      <h1 className="text-2xl font-black text-white">{title}</h1>
      {children}
    </main>
  );
}
