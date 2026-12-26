'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Headphones, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import { DELIVERY_TEXT, TEE_PRICE_INR, VIEW_ALT, DELIVERY_RANGE, deliveryDates, deliveryInr, deliveryRate, inr, printStart, subtotalInr, teeImage, type TeeProduct } from '@/lib/shop';
import { useBag } from './cart';

export const primary = 'flex h-14 w-full items-center justify-center rounded-md bg-neutral-950 px-5 text-base font-bold text-white hover:bg-neutral-800 disabled:bg-neutral-300 disabled:text-neutral-600';
export const secondary = 'flex h-14 w-full items-center justify-center rounded-md border border-neutral-950 bg-white px-5 text-base font-bold text-neutral-950 hover:bg-neutral-100 disabled:border-neutral-300 disabled:text-neutral-500';

/** Today's delivery dates. Worked out in the browser, because the pages themselves are built ahead of time. */
export function useDeliveryDates() {
  const { config } = useBag();
  const [text, setText] = useState('');
  useEffect(() => {
    if (!config) return;
    const start = printStart(new Date(), config.printing);
    const day = start.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
    setText(config.printing ? `Expected ${deliveryDates(start)}` : `First orders go to print on ${day}. Expected ${deliveryDates(start)}`);
  }, [config]);
  return text;
}

export function TeeCard({ tee, eager = false }: { tee: TeeProduct; eager?: boolean }) {
  return (
    <Link href={`/shop/${tee.slug}`} className="group block">
      <div className="relative aspect-square overflow-hidden rounded-md bg-neutral-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={teeImage(tee.slug, 'model', true)} srcSet={`${teeImage(tee.slug, 'model', true)} 600w, ${teeImage(tee.slug, 'model')} 1200w`} sizes="(min-width: 1024px) 270px, 48vw" alt={`${tee.name}, ${VIEW_ALT.model}`} width={600} height={600} loading={eager ? 'eager' : 'lazy'} className="h-full w-full object-cover" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={teeImage(tee.slug, 'front', true)} alt="" aria-hidden width={600} height={600} loading="lazy" className="absolute inset-0 hidden h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100 sm:block" />
      </div>
      <p className="mt-3 text-xs text-neutral-600">{tee.kind}</p>
      <h3 className="text-sm font-bold group-hover:underline sm:text-base">{tee.name} T-shirt</h3>
      <p className="mt-0.5 text-base font-black">{inr(TEE_PRICE_INR)}</p>
      <p className="mt-1 text-xs text-neutral-600">{DELIVERY_TEXT}</p>
    </Link>
  );
}

const PROMISES = [
  { icon: Truck, title: DELIVERY_TEXT, body: 'Printed for you, then sent by courier with tracking.' },
  { icon: ShieldCheck, title: 'Secure payment', body: 'UPI, cards and net banking through Razorpay.' },
  { icon: RefreshCw, title: 'Faulty? Replaced', body: 'Damaged, misprinted or wrong item: tell us within 5 days.' },
  { icon: Headphones, title: 'Help on every order', body: 'Write to us from your order page.' },
];

export function Promises() {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
      {PROMISES.map(({ icon: Icon, title, body }) => (
        <li key={title}>
          <Icon className="h-6 w-6" strokeWidth={1.75} />
          <p className="mt-2 text-sm font-bold">{title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-neutral-600">{body}</p>
        </li>
      ))}
    </ul>
  );
}

const STEPS = [['Bag', '/shop/bag'], ['Address', '/shop/checkout'], ['Review and pay', '/shop/checkout/pay']];

export function Steps({ at }: { at: 0 | 1 | 2 }) {
  return (
    <ol className="flex items-center gap-2 text-xs font-semibold sm:text-sm">
      {STEPS.map(([name, href], i) => {
        const mark = (
          <span className="flex items-center gap-1.5">
            <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${i <= at ? 'bg-neutral-950 text-white' : 'bg-neutral-200 text-neutral-600'}`}>{i < at ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
            <span className={i <= at ? '' : 'text-neutral-500'}>{name}</span>
          </span>
        );
        return (
          <li key={name} aria-current={i === at ? 'step' : undefined} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden className="h-px w-4 bg-neutral-300 sm:w-10" />}
            {i < at ? <Link href={href} className="hover:underline">{mark}</Link> : mark}
          </li>
        );
      })}
    </ol>
  );
}

/** Item total, delivery and what to pay. Before the PIN code is confirmed, delivery is a range. */
export function PriceDetails({ pincode, children }: { pincode?: string; children?: React.ReactNode }) {
  const { lines, count } = useBag();
  const dates = useDeliveryDates();
  const subtotal = subtotalInr(lines);
  const low = deliveryInr(lines, pincode ? deliveryRate(pincode) : DELIVERY_RANGE.min);
  const high = deliveryInr(lines, pincode ? deliveryRate(pincode) : DELIVERY_RANGE.max);
  const range = (add: number) => (low === high ? inr(add + low) : `${inr(add + low)} to ${inr(add + high)}`);
  return (
    <aside className="rounded-lg border border-neutral-200 p-5 md:sticky md:top-24">
      <h2 className="text-base font-bold">Price details</h2>
      <dl className="mt-4 space-y-2.5 text-sm">
        <div className="flex justify-between"><dt className="text-neutral-600">{count} T-shirt{count === 1 ? '' : 's'}</dt><dd>{inr(subtotal)}</dd></div>
        <div className="flex justify-between"><dt className="text-neutral-600">Delivery</dt><dd>{range(0)}</dd></div>
        <div className="flex justify-between border-t border-neutral-200 pt-3 text-lg font-black"><dt>Total</dt><dd>{range(subtotal)}</dd></div>
      </dl>
      <p className="mt-1 text-xs text-neutral-600">All taxes included.{!pincode && ' You see the exact delivery charge before you pay.'}</p>
      {children}
      <p className="mt-4 flex items-start gap-2 text-sm"><Truck className="mt-0.5 h-4 w-4 shrink-0" /><span>{DELIVERY_TEXT}{dates && <span className="block text-xs text-neutral-600">{dates}</span>}</span></p>
    </aside>
  );
}

export function Centre({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-md space-y-5 px-4 py-24 text-center text-neutral-600">
      <h1 className="text-2xl font-black text-neutral-950">{title}</h1>
      {children}
    </main>
  );
}

/** Shown instead of a checkout page while the bag loads or when it is empty. Null means carry on. */
export function useBagGate(): React.ReactElement | null {
  const { ready, count, config } = useBag();
  if (!ready || !config) return <Centre title="Your bag"><p>Loading…</p></Centre>;
  if (!count) return <Centre title="Your bag is empty"><p>Pick a T-shirt and it will show up here.</p><Link href="/shop" className={primary}>See the T-shirts</Link></Centre>;
  return null;
}
