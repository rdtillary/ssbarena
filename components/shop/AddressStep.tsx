'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { isPhoneLogin } from '@/lib/login-id';
import { EMPTY_ADDRESS, STATES, checkAddress, type Address } from '@/lib/shop';
import { useBag } from './cart';
import { PriceDetails, Steps, primary, useBagGate } from './ui';

const input = 'mt-1.5 h-12 w-full rounded-md border border-neutral-300 bg-white px-3 text-base font-normal text-neutral-950 placeholder:text-neutral-500 focus:border-neutral-950 focus:outline-none focus:ring-1 focus:ring-neutral-950 aria-[invalid=true]:border-red-600';

export function AddressStep() {
  const { saveAddress } = useBag();
  const router = useRouter();
  const gate = useBagGate();
  if (gate) return gate;
  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">
      <Steps at={1} />
      <div className="mt-6 md:grid md:grid-cols-[1.4fr_1fr] md:gap-12">
        <div>
          <h1 className="text-2xl font-black">Delivery address</h1>
          <AddressForm button="Continue" onDone={(a) => { saveAddress(a); router.push('/shop/checkout/pay'); }} />
          <p className="mt-3 text-xs leading-relaxed text-neutral-600">You will check everything before paying. We share your address with our printer and courier only to deliver this order.</p>
        </div>
        <div className="mt-8 md:mt-0"><PriceDetails /></div>
      </div>
    </main>
  );
}

/** Contact and address fields, checked before onDone gets them. */
export function AddressForm({ button, busy = false, onDone }: { button: string; busy?: boolean; onDone: (a: Address) => void }) {
  const { ready, address } = useBag();
  const [a, setA] = useState<Address>(EMPTY_ADDRESS);
  const [bad, setBad] = useState<{ field: keyof Address; error: string } | null>(null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!ready) return;
    setA(address);
    // Signed-in buyers: fill in the email or phone they signed up with.
    createClient().auth.getUser().then(({ data }) => {
      const email = data.user?.email;
      if (!email) return;
      setA((x) => (isPhoneLogin(email) ? { ...x, phone: x.phone || email.split('@')[0].slice(-10) } : { ...x, email: x.email || email }));
    });
    // Only when the saved address has been read, so typing is never overwritten.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const next = (e: React.FormEvent) => {
    e.preventDefault();
    const checked = checkAddress(a);
    if ('error' in checked) {
      setBad(checked);
      (form.current?.elements.namedItem(checked.field) as HTMLElement | null)?.focus();
      return;
    }
    onDone(checked.ok);
  };

  const change = (k: keyof Address, value: string) => {
    setA((x) => ({ ...x, [k]: value }));
    if (bad?.field === k) setBad(null);
  };

  const wrong = (k: keyof Address) => bad?.field === k && <span id="shop-error" className="mt-1 block text-xs font-bold text-red-700">{bad.error}</span>;
  const field = (k: keyof Address, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, wide = false) => (
    <label className={`block text-sm font-semibold ${wide ? 'sm:col-span-2' : ''}`}>
      {label}
      <input name={k} value={a[k]} onChange={(e) => change(k, e.target.value)} aria-invalid={bad?.field === k} aria-describedby={bad?.field === k ? 'shop-error' : undefined} className={input} {...props} />
      {wrong(k)}
    </label>
  );

  return (
    <form ref={form} onSubmit={next} noValidate>
      <h2 className="mt-6 text-sm font-bold text-neutral-600">Contact</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {field('name', 'Full name', { autoComplete: 'name', maxLength: 60 }, true)}
        {field('phone', 'Mobile number', { autoComplete: 'tel-national', inputMode: 'tel', maxLength: 16, placeholder: '10 digits, for the courier' })}
        {field('email', 'Email', { type: 'email', autoComplete: 'email', maxLength: 100 })}
      </div>
      <h2 className="mt-8 text-sm font-bold text-neutral-600">Where should we send it?</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {field('address', 'House number, street and area', { autoComplete: 'street-address', maxLength: 90 }, true)}
        {field('pincode', 'PIN code', { autoComplete: 'postal-code', inputMode: 'numeric', maxLength: 7 })}
        {field('city', 'City or town', { autoComplete: 'address-level2', maxLength: 40 })}
        <label className="block text-sm font-semibold sm:col-span-2">
          State
          <select name="state" value={a.state} onChange={(e) => change('state', e.target.value)} autoComplete="address-level1" aria-invalid={bad?.field === 'state'} aria-describedby={bad?.field === 'state' ? 'shop-error' : undefined} className={input}>
            <option value="">Choose your state</option>
            {STATES.map((s) => <option key={s}>{s}</option>)}
          </select>
          {wrong('state')}
        </label>
      </div>
      <button type="submit" disabled={busy} className={`mt-7 ${primary}`}>{button}</button>
    </form>
  );
}
