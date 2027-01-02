'use client';

import React, { useEffect, useState } from 'react';
import { AUTOPAY_CLOSED, clearAutopayTry, clearPayLink, hasAutopayTry, payLink } from '@/lib/autopay-try';
import { ONE_TIME_MONTHS, PASS_MONTHS, PASS_PRICE_INR, oneTimePrice } from '@/lib/pricing';
import { createClient } from '@/lib/supabase/client';
import { payOnce } from '@/lib/pay-once';

/** After an unfinished autopay: offer the 3-month pass, or every pay-once length for FamPay users. */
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

  const pay = async (m: number) => {
    setLoading(true);
    setError('');
    try {
      await payOnce({
        months: m,
        login,
        onPaid: () => {
          clearAutopayTry();
          clearPayLink();
          window.location.reload();
        },
        onError: setError,
      });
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
            <h2 className="text-lg font-black text-white">Don&apos;t want autopay?</h2>
            <p className="text-sm text-slate-300">
              Get Pro for {PASS_MONTHS} months with one payment. Nothing is charged later.
            </p>
            <button
              onClick={() => pay(PASS_MONTHS)}
              disabled={loading}
              className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-black disabled:opacity-50"
            >
              {loading ? 'Opening Razorpay...' : `${PASS_MONTHS} months for ₹${PASS_PRICE_INR}`}
            </button>
            {error && <p className="text-xs text-red-400">{error}</p>}
            <button onClick={() => setStep('pay')} className="w-full py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-bold">
              I use FamPay
            </button>
            <button onClick={close} className="text-sm text-slate-400 py-2">
              Not now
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
                  <span className="block text-xs text-amber-400">₹{oneTimePrice(m)}</span>
                </button>
              ))}
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
            <button onClick={() => pay(months)} disabled={loading} className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-black disabled:opacity-50">
              {loading ? 'Opening Razorpay...' : `Pay ₹${oneTimePrice(months)} once`}
            </button>
            <button onClick={close} className="text-xs text-slate-400">Close</button>
          </>
        )}
      </div>
    </div>
  );
}
