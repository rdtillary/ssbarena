'use client';

import { isPhoneLogin } from '@/lib/login-id';
import React, { useEffect, useState } from 'react';
import { X, CheckCircle2, Gift, ShieldCheck, Sparkles } from 'lucide-react';
import { LIFETIME_PRICE_INR, PASS_MONTHS, PASS_PRICE_INR, PRO_PERIOD_DAYS, PRO_PRICE_INR, type ProPlan } from '@/lib/pricing';
import { payOnce } from '@/lib/pay-once';
import { createClient } from '@/lib/supabase/client';
import { razorpayAppOptions } from '@/lib/play-app';
import { useBrand } from '@/components/institute/BrandProvider';
import { expiredMessage } from '@/lib/institute';
import { giftOffer, useGift } from '@/components/shop/useGift';
import { utmNotes } from '@/lib/utm';
import { AUTOPAY_CLOSED, clearAutopayTry, markAutopayTry } from '@/lib/autopay-try';

declare global {
  interface Window {
    Razorpay: any;
  }
}

interface Props {
  open: boolean;
  onClose: () => void;
  userEmail?: string | null;
  isPro?: boolean;
  proUntil?: string | null;
  onSuccess: () => void;
  onRequireAuth: () => void;
  /** Plan selected when the modal opens. Defaults to monthly. */
  initialPlan?: ProPlan;
}

interface SubInfo {
  status: string;
  current_end: string | null;
}

export function ProCheckoutModal({
  open,
  onClose,
  userEmail,
  isPro = false,
  proUntil = null,
  onSuccess,
  onRequireAuth,
  initialPlan = 'monthly',
}: Props) {
  const { membership } = useBrand();
  const giftLeft = useGift()?.left || 0;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [sub, setSub] = useState<SubInfo | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const priceInr = PRO_PRICE_INR;
  const [plan, setPlan] = useState<ProPlan>('monthly');
  // True after "Cancel autopay" is tapped: shows the pass once, next to the real cancel button.
  const [leaving, setLeaving] = useState(false);
  // Set only for people who bought the Lifetime Pass.
  const [mentor, setMentor] = useState<string | null>(null);

  const loadMentor = async () => {
    try {
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth?.user) return;
      const { data: p } = await supabase
        .from('profiles')
        .select('lifetime_pass_at, mentor_candidate_id')
        .eq('id', auth.user.id)
        .maybeSingle();
      if (!p?.lifetime_pass_at) return;
      const { data: c } = p.mentor_candidate_id
        ? await supabase
            .from('recommended_candidates')
            .select('name, ssb_name')
            .eq('id', p.mentor_candidate_id)
            .maybeSingle()
        : { data: null };
      setMentor(c ? `Your mentor: ${c.name} (${c.ssb_name}).` : 'Your mentor will be assigned soon.');
    } catch {
      setMentor(null);
    }
  };

  const loadSub = async () => {
    try {
      const res = await fetch('/api/razorpay/subscription', { cache: 'no-store' });
      const data = await res.json();
      setSub(data?.subscription || null);
    } catch {
      setSub(null);
    }
  };

  useEffect(() => {
    if (!open) return;
    setError('');
    setNotice('');
    setPlan(initialPlan);
    setLeaving(false);
    setMentor(null);
    if (userEmail) {
      loadSub();
      loadMentor();
    } else setSub(null);
  }, [open, userEmail, initialPlan]);

  if (!open) return null;

  // Coaching students never pay here: their academy does.
  if (membership.institute) {
    const { name } = membership.institute;
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-sm w-full p-6 text-center space-y-4">
          <p className="text-sm font-bold text-white">
            {membership.active ? `Your batch with ${name} already includes this.` : expiredMessage(name)}
          </p>
          <button onClick={onClose} className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 text-sm font-black">Close</button>
        </div>
      </div>
    );
  }

  const loadRazorpayScript = () =>
    new Promise<boolean>((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const fmtDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

  const handlePay = async () => {
    if (!userEmail) {
      onClose();
      onRequireAuth();
      return;
    }

    setLoading(true);
    setError('');
    setNotice('');
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) throw new Error('Could not load Razorpay checkout. Check your connection.');

      const res = await fetch('/api/razorpay/create-subscription', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start the subscription');

      const options = {
        key: data.keyId,
        subscription_id: data.subscriptionId,
        ...razorpayAppOptions(),
        name: 'SSB Arena',
        description: `Pro Subscription: ₹${priceInr}/month (autopay, cancel any time)`,
        prefill: isPhoneLogin(userEmail) ? { contact: userEmail!.split('@')[0] } : { email: userEmail },
        theme: { color: '#F59E0B' },
        notes: utmNotes(),
        modal: {
          ondismiss: () => {
            setError('Payment cancelled. You can try again any time.');
            window.dispatchEvent(new Event(AUTOPAY_CLOSED));
          },
        },
        handler: async function (response: any) {
          clearAutopayTry();
          setError('');
          try {
            const verifyRes = await fetch('/api/razorpay/verify-subscription', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_subscription_id: response.razorpay_subscription_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            if (verifyRes.ok) {
              onSuccess();
              onClose();
            } else {
              setError('Payment received, activation pending. Refresh in 10 seconds.');
            }
          } catch {
            setError('Payment received, activation pending. Refresh in 10 seconds.');
          }
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (resp: any) => {
        setError(resp?.error?.description || 'Payment failed. Please try again.');
      });
      markAutopayTry();
      rzp.open();
    } catch (err: any) {
      setError(err.message || 'Payment initialization failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLifetime = async () => {
    if (!userEmail) {
      onClose();
      onRequireAuth();
      return;
    }

    setLoading(true);
    setError('');
    setNotice('');
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) throw new Error('Could not load Razorpay checkout. Check your connection.');

      const res = await fetch('/api/razorpay/create-order', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start the payment');

      const rzp = new window.Razorpay({
        key: data.keyId,
        order_id: data.orderId,
        ...razorpayAppOptions(),
        amount: data.amount,
        currency: data.currency,
        name: 'SSB Arena',
        description: `Lifetime Pass: ₹${LIFETIME_PRICE_INR} one-time`,
        prefill: isPhoneLogin(userEmail) ? { contact: userEmail!.split('@')[0] } : { email: userEmail },
        theme: { color: '#F59E0B' },
        notes: utmNotes(),
        modal: {
          ondismiss: () => setError('Payment cancelled. You can try again any time.'),
        },
        handler: async function (response: any) {
          setError('');
          try {
            const verifyRes = await fetch('/api/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(response),
            });
            if (verifyRes.ok) {
              const done = await verifyRes.json().catch(() => null);
              if (done?.freeShirt) {
                window.location.href = '/shop/gift';
                return;
              }
              onSuccess();
              onClose();
            } else {
              setError('Payment received, activation pending. Refresh in 10 seconds.');
            }
          } catch {
            setError('Payment received, activation pending. Refresh in 10 seconds.');
          }
        },
      });
      rzp.on('payment.failed', (resp: any) => {
        setError(resp?.error?.description || 'Payment failed. Please try again.');
      });
      rzp.open();
    } catch (err: any) {
      setError(err.message || 'Payment initialization failed');
    } finally {
      setLoading(false);
    }
  };

  const handlePass = async () => {
    if (!userEmail) {
      onClose();
      onRequireAuth();
      return;
    }
    setLoading(true);
    setError('');
    setNotice('');
    try {
      await payOnce({
        months: PASS_MONTHS,
        login: userEmail,
        onPaid: () => {
          clearAutopayTry();
          onSuccess();
          onClose();
        },
        onError: setError,
        onDismiss: () => setError('Payment cancelled. You can try again any time.'),
      });
    } catch (err: any) {
      setError(err.message || 'Payment initialization failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    setCancelling(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/razorpay/subscription', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not cancel. Please try again.');
      setNotice('Autopay cancelled. No further charges will be made.');
      setLeaving(false);
      await loadSub();
    } catch (err: any) {
      setError(err.message || 'Could not cancel. Please try again.');
    } finally {
      setCancelling(false);
    }
  };

  const hasSub = Boolean(sub);
  const isCancelling = sub?.status === 'cancelling';
  // Pro without a subscription row (manual grant or an earlier one-time payment): info only.
  const proInfoOnly = isPro && !hasSub;
  const showManage = hasSub || isPro;
  const isLifetime = isPro && !proUntil;
  const lifetimeSelected = plan === 'lifetime';
  // Pro that will end by itself can be extended with the pass. With autopay on, it shows only on the cancel step.
  const canExtend = showManage && !isLifetime && (proInfoOnly || isCancelling);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full max-h-[92dvh] overflow-y-auto p-5 relative shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white p-1"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 text-xs font-semibold mb-2">
          <Sparkles className="w-3.5 h-3.5" /> PRO SUBSCRIPTION
        </div>

        <h2 className="text-xl font-black text-white">
          {showManage ? 'Your Pro Subscription' : 'Unlock All SSB Drills'}
        </h2>
        <p className="text-slate-400 text-sm mt-1">
          {isLifetime
            ? `Lifetime access is active.${mentor ? ` ${mentor}` : ''}`
            : proInfoOnly
            ? proUntil
              ? `Pro is active until ${fmtDate(proUntil)}.`
              : 'Pro is active on your account.'
            : hasSub
            ? isCancelling
              ? `Autopay is cancelled. Pro stays active until ${fmtDate(sub!.current_end) || 'the end of your paid month'}.`
              : `Autopay is on: ₹${priceInr} is charged every month.${
                  sub!.current_end ? ` Next renewal around ${fmtDate(sub!.current_end)}.` : ''
                }`
            : 'Pick a plan.'}
        </p>

        {!showManage && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {(
              [
                { id: 'monthly', price: priceInr, name: '1 month', note: 'autopay, cancel any time' },
                { id: 'pass', price: PASS_PRICE_INR, name: `${PASS_MONTHS} months`, note: 'pay once, no autopay' },
                { id: 'lifetime', price: LIFETIME_PRICE_INR, name: 'Lifetime', note: 'pay once, with mentor' },
              ] as const
            ).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setPlan(o.id);
                  setError('');
                }}
                aria-pressed={plan === o.id}
                className={`p-2.5 rounded-xl bg-slate-950 border text-left transition ${
                  plan === o.id ? 'border-amber-500' : 'border-slate-800 hover:border-slate-600'
                }`}
              >
                <span className="block text-xs font-bold text-white">{o.name}</span>
                <span className="block text-xl font-black text-amber-400">₹{o.price}</span>
                <span className="block text-slate-400 text-[11px] leading-tight mt-1">{o.note}</span>
                {o.id === 'lifetime' && giftLeft > 0 && <span className="block text-emerald-400 text-xs font-bold mt-1">+ free T-shirt</span>}
              </button>
            ))}
          </div>
        )}

        <ul className="space-y-1.5 text-[13px] text-slate-300 my-3">
          <li className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            PPDT: 50+ scenes, stories &amp; narration transcripts
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            OLQ report on all 15 qualities
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            All OIR, TAT, WAT &amp; SRT sets
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            Unlimited Lecturette practice
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            NDA, CDS &amp; AFCAT exam capsules while your plan is active
          </li>
          {!isLifetime && (showManage || lifetimeSelected) && (
            <>
              {giftLeft > 0 && (
                <li className="flex items-center gap-2 font-bold text-emerald-400">
                  <Gift className="w-4 h-4 shrink-0" />
                  {giftOffer(giftLeft)}, delivery included
                </li>
              )}
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                Lifetime: recommended-candidate mentor till you become an officer
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                Lifetime access, no renewals
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                Every exam capsule &amp; mock test unlocked, nothing locked, ever
              </li>
            </>
          )}
        </ul>

        {error && (
          <p className="text-xs text-red-400 bg-red-950/50 border border-red-800 rounded-lg p-2.5 mb-3">
            {error}
          </p>
        )}
        {notice && (
          <p className="text-xs text-emerald-400 bg-emerald-950/50 border border-emerald-800 rounded-lg p-2.5 mb-3">
            {notice}
          </p>
        )}

        {proInfoOnly ? null : !showManage && lifetimeSelected ? (
          <>
            <button
              onClick={handleLifetime}
              disabled={loading}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base transition disabled:opacity-50"
            >
              {loading ? 'Opening Razorpay...' : `Get Lifetime Pass ₹${LIFETIME_PRICE_INR}`}
            </button>
            <p className="text-[11px] text-slate-500 text-center mt-2">
              One-time payment. Selection is not guaranteed.
            </p>
          </>
        ) : !showManage && plan === 'pass' ? (
          <>
            <button
              onClick={handlePass}
              disabled={loading}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base transition disabled:opacity-50"
            >
              {loading ? 'Opening Razorpay...' : `Get ${PASS_MONTHS} months for ₹${PASS_PRICE_INR}`}
            </button>
            <p className="text-[11px] text-slate-500 text-center mt-2">
              One payment for {PASS_MONTHS * PRO_PERIOD_DAYS} days. No autopay, nothing is charged later.
            </p>
          </>
        ) : hasSub ? (
          !isCancelling && (leaving ? (
            <div className="rounded-xl border border-slate-700 bg-slate-950 p-4 space-y-3">
              <p className="text-sm font-black text-white">Only need Pro till your SSB?</p>
              <p className="text-[13px] text-slate-300">
                Pay ₹{PASS_PRICE_INR} once and get {PASS_MONTHS} more months after the month you have paid for. Autopay
                stops, and nothing is charged later.
              </p>
              <button
                onClick={handlePass}
                disabled={loading || cancelling}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition disabled:opacity-50"
              >
                {loading ? 'Opening Razorpay...' : `Switch to ${PASS_MONTHS} months for ₹${PASS_PRICE_INR}`}
              </button>
              <button
                onClick={handleCancel}
                disabled={loading || cancelling}
                className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-red-300 font-bold text-sm transition disabled:opacity-50"
              >
                {cancelling ? 'Cancelling...' : 'Just cancel autopay'}
              </button>
              <p className="text-[11px] text-slate-500 text-center">
                If you cancel, Pro stays active till the end of the month you have paid for.
              </p>
            </div>
          ) : (
            <button
              onClick={() => setLeaving(true)}
              className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-red-300 font-bold text-sm transition"
            >
              Cancel autopay
            </button>
          ))
        ) : (
          <>
            <button
              onClick={handlePay}
              disabled={loading}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base transition disabled:opacity-50"
            >
              {loading ? 'Opening Razorpay...' : `Subscribe ₹${priceInr}/month`}
            </button>
            <p className="text-[11px] text-slate-500 text-center mt-2">
              By subscribing you authorise a recurring monthly charge of ₹{priceInr} until you cancel.
            </p>
          </>
        )}

        {canExtend && (
          <button
            onClick={handlePass}
            disabled={loading}
            className="w-full mt-3 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-amber-500/40 text-amber-300 font-black text-sm transition disabled:opacity-50"
          >
            {loading ? 'Opening Razorpay...' : `Add ${PASS_MONTHS} months for ₹${PASS_PRICE_INR}, no autopay`}
          </button>
        )}

        {showManage && !isLifetime && !leaving && (
          <>
            <button
              onClick={handleLifetime}
              disabled={loading}
              className="w-full mt-3 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition disabled:opacity-50"
            >
              {loading ? 'Opening Razorpay...' : `Upgrade to Lifetime ₹${LIFETIME_PRICE_INR}`}
            </button>
            <p className="text-[11px] text-slate-500 text-center mt-2">
              One-time payment. Monthly autopay is cancelled after you upgrade. Selection is not guaranteed.
            </p>
          </>
        )}

        <p className="text-[11px] text-slate-500 text-center mt-3 flex items-center justify-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5" /> Secured by Razorpay • UPI / GPay / PhonePe Supported
        </p>
      </div>
    </div>
  );
}
