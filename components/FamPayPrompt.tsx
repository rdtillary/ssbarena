'use client';

import React, { useEffect, useState } from 'react';
import { AUTOPAY_CLOSED, clearAutopayTry, clearPayLink, hasAutopayTry, payLink } from '@/lib/autopay-try';
import { ONE_TIME_MONTHS, PRO_PRICE_INR } from '@/lib/pricing';
import { createClient } from '@/lib/supabase/client';
import { razorpayAppOptions } from '@/lib/play-app';
import { isPhoneLogin } from '@/lib/login-id';
import { utmNotes } from '@/lib/utm';

/** After an unfinished autopay: ask about FamPay, and only then offer to pay once. */
export function FamPayPrompt() {
  const [step, setStep] = useState<'hidden' | 'ask' | 'pay'>('hidden');
  const [plain, setPlain] = useState(false); // ?pay=1: no FamPay wording
  const [login, setLogin] = useState('');
  const [months, setMonths] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const check = async () => {
      const link = payLink(); // read first, so it is saved before any sign-in
      const fromLink = Boolean(link);
      if (!fromLink && !hasAutopayTry()) return;
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth?.user) return;
      const { data: p } = await supabase
        .from('profiles')
        .select('is_pro, pro_expires_at')
        .eq('id', auth.user.id)
        .maybeSingle();
      const active = p?.is_pro && (!p.pro_expires_at || new Date(p.pro_expires_at) > new Date());
      // The link also lets a monthly member renew early; lifetime members never pay again.
      if (active && (!fromLink || !p.pro_expires_at)) {
        clearAutopayTry();
        clearPayLink();
        return;
      }
      setLogin(auth.user.email || '');
      setPlain(link === 'pay');
      setStep((s) => (s === 'hidden' ? (link === 'pay' ? 'pay' : 'ask') : s));
    };
    check();
    window.addEventListener(AUTOPAY_CLOSED, check);
    // Someone opening the link signed out should see it right after signing in.
    const { data: listener } = createClient().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') setTimeout(check, 0);
    });
    return () => {
      window.removeEventListener(AUTOPAY_CLOSED, check);
      listener.subscription.unsubscribe();
    };
  }, []);

  if (step === 'hidden') return null;

  const close = () => {
    clearAutopayTry();
    clearPayLink();
    setStep('hidden');
    setError('');
  };

  const pay = async () => {
    setLoading(true);
    setError('');
    try {
      if (!window.Razorpay) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('Could not load Razorpay. Check your connection.'));
          document.body.appendChild(script);
        });
      }
      const res = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ months }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start the payment');
      const rzp = new window.Razorpay({
        key: data.keyId,
        order_id: data.orderId,
        ...razorpayAppOptions(),
        amount: data.amount,
        currency: data.currency,
        name: 'SSB Arena',
        description: `Pro for ${months} month${months > 1 ? 's' : ''}, one-time`,
        prefill: isPhoneLogin(login) ? { contact: login.split('@')[0] } : { email: login },
        theme: { color: '#F59E0B' },
        notes: utmNotes(),
        handler: async (response: any) => {
          const ok = await fetch('/api/razorpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(response),
          })
            .then((r) => r.ok)
            .catch(() => false);
          clearAutopayTry();
          clearPayLink();
          if (ok) window.location.reload();
          else setError('Payment received, activation pending. Refresh in 10 seconds.');
        },
      });
      rzp.on('payment.failed', (r: any) => setError(r?.error?.description || 'Payment failed. Please try again.'));
      rzp.open();
    } catch (e: any) {
      setError(e?.message || 'Payment could not start.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-sm w-full p-5 space-y-3 text-center">
        {step === 'ask' ? (
          <>
            <h2 className="text-lg font-black text-white">Autopay not working?</h2>
            <p className="text-sm text-slate-300">Are you a FamPay user?</p>
            <button onClick={() => setStep('pay')} className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-black">
              Yes, I use FamPay
            </button>
            <button onClick={close} className="w-full py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-bold">
              No
            </button>
          </>
        ) : (
          <>
            <h2 className="text-lg font-black text-white">{plain ? 'Get SSB Arena Pro' : <>FamPay doesn&apos;t allow autopay</>}</h2>
            <p className="text-sm text-slate-300">
              {plain ? 'Pay once. Nothing is charged later.' : 'Pay once instead. No autopay, nothing is charged later.'}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {ONE_TIME_MONTHS.map((m) => (
                <button
                  key={m}
                  onClick={() => setMonths(m)}
                  aria-pressed={months === m}
                  className={`p-2 rounded-xl bg-slate-950 border ${months === m ? 'border-amber-500' : 'border-slate-800'}`}
                >
                  <span className="block text-sm font-black text-white">{m} month{m > 1 ? 's' : ''}</span>
                  <span className="block text-xs text-amber-400">₹{m * PRO_PRICE_INR}</span>
                </button>
              ))}
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
            <button onClick={pay} disabled={loading} className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-black disabled:opacity-50">
              {loading ? 'Opening Razorpay...' : `Pay ₹${months * PRO_PRICE_INR} once`}
            </button>
            <button onClick={close} className="text-xs text-slate-400">Close</button>
          </>
        )}
      </div>
    </div>
  );
}
