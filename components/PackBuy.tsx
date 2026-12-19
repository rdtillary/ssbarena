'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { isPhoneLogin } from '@/lib/login-id';

const loadRazorpay = () =>
  new Promise<boolean>((resolve) => {
    const w = window as any;
    if (w.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

/** Opens Razorpay checkout for a mini pack. The price comes from the server. */
export function usePackBuy(packId: string, title: string, onBought: () => void | Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const buy = async () => {
    setBusy(true);
    setMessage('');
    try {
      if (!(await loadRazorpay())) throw new Error('Could not load Razorpay checkout. Check your connection.');
      const res = await fetch('/api/packs/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packId }),
      });
      const order = await res.json();
      if (!res.ok) throw new Error(order.error || 'Could not start the payment');
      const email = (await createClient().auth.getUser()).data.user?.email;
      const checkout = new (window as any).Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'SSB Arena',
        description: title,
        prefill: !email ? {} : isPhoneLogin(email) ? { contact: email.split('@')[0] } : { email },
        theme: { color: '#F59E0B' },
        modal: { ondismiss: () => setBusy(false) },
        handler: async (response: any) => {
          const v = await fetch('/api/razorpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(response),
          });
          setMessage(
            v.ok
              ? 'Payment successful. All 30 days are unlocked.'
              : 'Payment received but not confirmed yet. Refresh in a minute; contact us if it stays locked.'
          );
          await onBought();
          setBusy(false);
        },
      });
      checkout.open();
    } catch (e: any) {
      setMessage(e.message || 'Could not start the payment');
      setBusy(false);
    }
  };

  return { buy, busy, message };
}

export interface PackInfo {
  id: string;
  title: string;
  tagline: string;
  priceInr: number;
  days: number;
  minutesPerDay: number;
  freeDays: number[];
  bullets: string[];
  owned: boolean;
  completed: number[];
}

export function usePacks() {
  const [packs, setPacks] = useState<PackInfo[] | null>(null);
  const [error, setError] = useState('');
  const load = async () => {
    try {
      const res = await fetch('/api/packs', { cache: 'no-store' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setPacks(d.packs);
      setError('');
    } catch (e: any) {
      setError(e.message || 'Could not load the packs.');
    }
  };
  return { packs, error, load };
}
