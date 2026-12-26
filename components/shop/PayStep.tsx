'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { razorpayAppOptions } from '@/lib/play-app';
import { utmNotes } from '@/lib/utm';
import { MAX_PER_ORDER, TEE_PRICE_INR, checkAddress, deliveryInr, deliveryRate, getTee, inr, subtotalInr, teeImage } from '@/lib/shop';
import { useBag } from './cart';
import { Centre, PriceDetails, Steps, primary, useBagGate } from './ui';

const loadRazorpay = () =>
  new Promise<boolean>((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

/** The last page before paying: items, address, delivery and the full price. */
export function PayStep() {
  const { lines, count, ready, config, address, clear } = useBag();
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState(false);

  const checked = checkAddress(address);
  const to = 'ok' in checked ? checked.ok : null;
  const needsAddress = ready && count > 0 && !to;
  useEffect(() => {
    if (needsAddress) router.replace('/shop/checkout');
  }, [needsAddress, router]);

  const gate = useBagGate();
  if (paid) return <Centre title="Payment received"><p>Opening your order…</p></Centre>;
  if (gate) return gate;
  if (!to) return <Centre title="Delivery address"><p>Opening the address page…</p></Centre>;

  const total = subtotalInr(lines) + deliveryInr(lines, deliveryRate(to.pincode));
  const tooMany = count > MAX_PER_ORDER;

  const pay = async () => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      if (!(await loadRazorpay())) throw new Error('The payment window could not load. Check your connection and try again.');
      const res = await fetch('/api/shop/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lines, address: to, total, utm: utmNotes() }),
      });
      const order = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(order.error || 'Could not start the payment. Please try again.');
      new (window as any).Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'SSB Arena Store',
        description: `${count} T-shirt${count === 1 ? '' : 's'}`,
        prefill: { name: to.name, email: to.email, contact: `+91${to.phone}` },
        theme: { color: '#0A0A0A' },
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
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">
      <Steps at={2} />
      <h1 className="mt-6 text-2xl font-black">Review your order</h1>
      <div className="mt-5 md:grid md:grid-cols-[1.4fr_1fr] md:gap-12">
        <div className="space-y-4">
          <section className="rounded-lg border border-neutral-200 p-5">
            <div className="flex items-center justify-between"><h2 className="font-bold">Delivering to</h2><Link href="/shop/checkout" className="text-sm font-semibold underline">Change</Link></div>
            <p className="mt-2 break-words text-sm leading-relaxed text-neutral-700"><b className="text-neutral-950">{to.name}</b><br />{to.address}<br />{to.city}, {to.state} {to.pincode}<br />{to.phone}<br />{to.email}</p>
          </section>
          <section className="rounded-lg border border-neutral-200 p-5">
            <div className="flex items-center justify-between"><h2 className="font-bold">Items</h2><Link href="/shop/bag" className="text-sm font-semibold underline">Edit bag</Link></div>
            <ul className="mt-2 divide-y divide-neutral-200">
              {lines.map((l) => (
                <li key={`${l.slug}${l.size}`} className="flex items-center gap-4 py-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={teeImage(l.slug, 'front', true)} alt="" width={600} height={600} className="h-16 w-16 rounded-md object-cover" />
                  <div className="min-w-0 flex-1"><p className="text-sm font-bold">{getTee(l.slug)!.name} T-shirt</p><p className="text-sm text-neutral-600">Size {l.size}, quantity {l.qty}</p></div>
                  <p className="text-sm font-semibold">{inr(l.qty * TEE_PRICE_INR)}</p>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-neutral-600">Please check the size. Each shirt is printed for you, so we replace faulty shirts but not wrong sizes. <Link href="/refund-policy#tshirts" className="underline">Returns policy</Link></p>
          </section>
        </div>
        <div className="mt-4 md:mt-0">
          <PriceDetails pincode={to.pincode}>
            <button type="button" onClick={pay} disabled={busy || tooMany || !config!.canBuy} className={`mt-5 ${primary}`}>
              {!config!.canBuy ? 'Orders open soon' : busy ? 'Opening payment…' : `Pay ${inr(total)}`}
            </button>
            {(error || tooMany) && <p role="alert" className="mt-3 text-sm font-bold text-red-700">{error || `You can order up to ${MAX_PER_ORDER} T-shirts at a time.`}</p>}
            <p className="mt-3 text-xs text-neutral-600">UPI, cards or net banking through Razorpay. No cash on delivery.</p>
          </PriceDetails>
        </div>
      </div>
    </main>
  );
}
