'use client';

import { razorpayAppOptions } from '@/lib/play-app';
import { isPhoneLogin } from '@/lib/login-id';
import { utmNotes } from '@/lib/utm';

function loadRazorpay() {
  if ((window as any).Razorpay) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load Razorpay. Check your connection.'));
    document.body.appendChild(script);
  });
}

/** Opens Razorpay for Pro paid once for some months (no autopay). Resolves when the checkout is open. */
export async function payOnce(opts: {
  months: number;
  login: string;
  onPaid: () => void;
  onError: (message: string) => void;
  onDismiss?: () => void;
}) {
  await loadRazorpay();
  const res = await fetch('/api/razorpay/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ months: opts.months }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not start the payment');
  const rzp = new (window as any).Razorpay({
    key: data.keyId,
    order_id: data.orderId,
    ...razorpayAppOptions(),
    amount: data.amount,
    currency: data.currency,
    name: 'SSB Arena',
    description: `Pro for ${opts.months} month${opts.months > 1 ? 's' : ''}, one-time`,
    prefill: isPhoneLogin(opts.login) ? { contact: opts.login.split('@')[0] } : { email: opts.login },
    theme: { color: '#F59E0B' },
    notes: utmNotes(),
    modal: { ondismiss: () => opts.onDismiss?.() },
    handler: async (response: any) => {
      const ok = await fetch('/api/razorpay/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(response),
      })
        .then((r) => r.ok)
        .catch(() => false);
      if (ok) opts.onPaid();
      else opts.onError('Payment received, activation pending. Refresh in 10 seconds.');
    },
  });
  rzp.on('payment.failed', (r: any) => opts.onError(r?.error?.description || 'Payment failed. Please try again.'));
  rzp.open();
}
