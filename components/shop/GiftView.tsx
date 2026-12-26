'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SIZES, SIZE_CHART, TEES, checkAddress, teeImage, type Address, type Size } from '@/lib/shop';
import { AddressForm } from './AddressStep';
import { LIFETIME_PRICE_INR } from '@/lib/pricing';
import { useBag } from './cart';
import { Centre, primary, secondary, useDeliveryDates } from './ui';
import { giftOffer, type GiftInfo } from './useGift';

/** What people see from the Instagram story: the offer, open to everyone, before they buy. */
function GiftOffer({ left, signedIn }: { left: number; signedIn: boolean }) {
  return (
    <main className="mx-auto max-w-2xl px-4 pb-16 pt-6">
      <h1 className="text-4xl font-black tracking-tight">Free T-shirt</h1>
      <p className="mt-2 text-lg font-bold">{giftOffer(left).replace('Free T-shirt for', 'For')} of the Lifetime Pass</p>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {TEES.map((t) => (
          <div key={t.slug}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={teeImage(t.slug, 'model', true)} alt={`${t.name} T-shirt`} width={600} height={600} className="aspect-square w-full rounded-md object-cover" />
            <p className="mt-1.5 text-sm font-bold">{t.name}</p>
          </div>
        ))}
      </div>
      <Link href="/?buy=lifetime" className={`${primary} mt-6`}>Get Lifetime Pass, ₹{LIFETIME_PRICE_INR}</Link>
      <p className="mt-3 text-sm text-neutral-700">Pay once and every SSB drill, exam capsule and mock test on SSB Arena stays open for you. After paying, pick your design and size. Delivery is free.</p>
      {!signedIn && <p className="mt-3 text-sm text-neutral-700">You will make a free account first, or sign in. Already bought it? Sign in and your T-shirt will be waiting on the home page.</p>}
      <Link href="/shop" className={`${secondary} mt-6`}>Buy only a T-shirt</Link>
    </main>
  );
}

export function GiftView() {
  const { ready, saveAddress } = useBag();
  const router = useRouter();
  const dates = useDeliveryDates();
  const [info, setInfo] = useState<GiftInfo | null>(null);
  const [slug, setSlug] = useState('');
  const [size, setSize] = useState<Size | ''>('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/shop/gift?claim=1', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setInfo)
      .catch(() => setError('Could not load this page. Please refresh.'));
  }, []);

  if (!info || !ready) return <Centre title="Your free T-shirt"><p>{error || 'Loading…'}</p></Centre>;
  if (!info.gift && info.left > 0) return <GiftOffer left={info.left} signedIn={info.signedIn} />;
  if (!info.gift) {
    return (
      <Centre title={info.signedIn ? 'No free T-shirt on this account' : 'Please sign in'}>
        <p>{info.signedIn ? 'It comes with the Lifetime Pass, while the offer lasts. Just paid? Wait a minute and refresh this page.' : 'Sign in with the account that bought the Lifetime Pass, then open this page again.'}</p>
        <Link href="/" className={primary}>Go to SSB Arena</Link>
      </Centre>
    );
  }
  if (info.gift.claimed) {
    return (
      <Centre title="You have already claimed it">
        <Link href={`/shop/order/${info.gift.orderNo}?k=${info.gift.key}`} className={primary}>Track your T-shirt</Link>
      </Centre>
    );
  }

  const claim = async (address: Address) => {
    if (busy) return;
    if (!slug || !size) {
      setError(!slug ? 'Choose a design first.' : 'Choose a size first.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setBusy(true);
    setError('');
    saveAddress(address);
    const r = await fetch('/api/shop/gift', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, size, address }) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (r?.ok && d?.key) return router.replace(`/shop/order/${d.orderNo}?k=${d.key}&new=1`);
    setError(d?.error || 'Could not save it. Please try again.');
    setBusy(false);
  };

  return (
    <main className="mx-auto max-w-2xl px-4 pb-16 pt-6">
      <h1 className="text-2xl font-black">Your free T-shirt</h1>
      <p className="mt-1 text-sm text-neutral-600">It comes with your Lifetime Pass. Delivery is free too.</p>
      {error && <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm font-bold text-red-700">{error}</p>}
      <fieldset className="mt-6">
        <legend className="font-bold">1. Pick a design</legend>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TEES.map((t) => (
            <button key={t.slug} type="button" aria-pressed={slug === t.slug} onClick={() => { setSlug(t.slug); setError(''); }} className={`overflow-hidden rounded-md border-2 text-left ${slug === t.slug ? 'border-neutral-950' : 'border-neutral-200 hover:border-neutral-400'}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={teeImage(t.slug, 'model', true)} alt="" width={600} height={600} className="aspect-square w-full object-cover" />
              <span className="block p-2 text-sm font-bold">{t.name}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-8">
        <legend className="font-bold">2. Pick a size</legend>
        <div className="mt-3 grid grid-cols-5 gap-2">
          {SIZES.map((s) => (
            <button key={s} type="button" aria-pressed={size === s} onClick={() => { setSize(s); setError(''); }} className={`h-12 rounded-md border text-sm font-bold ${size === s ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-300 hover:border-neutral-950'}`}>{s}</button>
          ))}
        </div>
        <p className="mt-2 text-xs text-neutral-600">{size ? `Chest ${SIZE_CHART[size].chest} in, length ${SIZE_CHART[size].length} in (the shirt, not your body). We cannot change a wrong size later.` : 'Match a T-shirt you already like. Sizes are chest 38, 40, 42, 44 and 46 inches.'}</p>
      </fieldset>
      <h2 className="mt-8 font-bold">3. Where should we send it?</h2>
      <AddressForm button={busy ? 'Sending…' : 'Get my free T-shirt'} busy={busy} onDone={claim} />
      {dates && <p className="mt-3 text-sm text-neutral-600">{dates}.</p>}
    </main>
  );
}
