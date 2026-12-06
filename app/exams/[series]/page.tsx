'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Lock } from 'lucide-react';
import { SeriesCard, useSeries } from '@/components/ExamCards';
import { MockTestInfo, seriesOpen } from '@/lib/exams';
import { createClient } from '@/lib/supabase/client';
import { isPhoneLogin } from '@/lib/login-id';

const loadRazorpay = () =>
  new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

export default function SeriesPage() {
  const id = String(useParams().series);
  const { series, error, reload } = useSeries();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const s = series?.find((x) => x.id === id);
  const canBuy = Boolean(s && !s.owned && seriesOpen(s) && s.tests.some((t) => !t.is_free));

  const buy = async () => {
    if (!s) return;
    setBusy(true);
    setMessage('');
    try {
      if (!(await loadRazorpay())) throw new Error('Could not load Razorpay checkout. Check your connection.');
      const res = await fetch('/api/exams/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seriesId: s.id }),
      });
      const order = await res.json();
      if (!res.ok) throw new Error(order.error || 'Could not start the payment');
      const email = (await createClient().auth.getUser()).data.user?.email;
      const checkout = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'SSB Arena',
        description: `${s.short} Test Series + SSB Pack till exam`,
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
              ? 'Payment successful. Your tests and SSB Pack are unlocked.'
              : 'Payment received but not confirmed yet. Refresh in a minute; contact us if it stays locked.'
          );
          await reload();
          setBusy(false);
        },
      });
      checkout.open();
    } catch (e: any) {
      setMessage(e.message);
      setBusy(false);
    }
  };

  const row = (t: MockTestInfo) => {
    const open = t.is_free || s!.owned;
    const a = t.attempt;
    return (
      <div key={t.id} className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className={`text-[10px] font-black px-2 py-0.5 rounded ${t.is_free ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
            {t.is_free ? 'FREE' : 'PAID'}
          </span>
          <h3 className="text-sm font-bold text-white mt-1.5">{t.title}</h3>
          <p className="text-[11px] text-slate-400">
            {t.question_count} questions · {t.duration_minutes} min
            {a?.submitted && ` · Last score ${a.score}`}
          </p>
        </div>
        {open ? (
          <Link href={`/exams/test/${t.id}`} className="px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-black shrink-0">
            {!a ? 'Start' : a.submitted ? 'Result' : 'Resume'}
          </Link>
        ) : (
          <span className="px-3 py-2 rounded-lg bg-slate-800 text-slate-400 text-xs font-bold flex items-center gap-1 shrink-0">
            <Lock className="w-3.5 h-3.5" /> Locked
          </span>
        )}
      </div>
    );
  };

  return (
    <main className="max-w-3xl mx-auto px-4 py-6 pb-24 space-y-4">
      <Link href="/?tab=exam" className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white">
        <ArrowLeft className="w-4 h-4" /> All exams
      </Link>
      {error && <p className="text-xs text-red-300">{error}</p>}
      {!series && !error && <p className="text-xs text-slate-400">Loading…</p>}
      {series && !s && <p className="text-sm text-slate-300">Test series not found.</p>}
      {s && (
        <>
          <SeriesCard s={s} detail={false} />
          {message && <p role="status" className="p-3 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold">{message}</p>}
          {s.owned ? (
            <p className="text-xs font-bold text-emerald-400">Unlocked till your exam day.</p>
          ) : (
            <>
              <button type="button" onClick={buy} disabled={!canBuy || busy} className="w-full py-3.5 rounded-xl bg-amber-500 text-slate-950 font-black disabled:opacity-50">
                {busy ? 'Please wait…' : canBuy ? `Buy for ₹${s.priceInr}` : seriesOpen(s) ? 'Full tests coming soon' : 'Sales closed'}
              </button>
              <p className="text-[11px] text-slate-500 text-center">
                One-time payment, no auto-renewal. Tests and SSB Pack stay open till the end of 11 April 2027.
              </p>
            </>
          )}
          <div className="space-y-3">{s.tests.map(row)}</div>
        </>
      )}
    </main>
  );
}
