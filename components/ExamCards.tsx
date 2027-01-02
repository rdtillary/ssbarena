'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { GraduationCap, Languages, Zap, ShieldCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import { FALLBACK_EXAM_IMAGE, SeriesInfo, seriesOpen } from '@/lib/exams';
import { NDA2_GUIDE_PATH, NDA2_GUIDE_PRICE_INR } from '@/lib/nda2-guide-path';
import { PrepMeter } from '@/components/PrepBar';
import { isChapterTest } from '@/lib/chapters';
import { createClient } from '@/lib/supabase/client';
import { razorpayAppOptions } from '@/lib/play-app';
import { isPhoneLogin } from '@/lib/login-id';
import { utmNotes } from '@/lib/utm';
import { PRO_PRICE_INR } from '@/lib/pricing';
import { UnpaidCapsule } from '@/components/UnpaidCapsule';

const examDay = (d: string) =>
  new Date(`${d}T00:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

const loadRazorpay = () =>
  new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

/** Opens Razorpay checkout for a capsule. Used by the home card and the capsule page. */
export function useBuySeries(s: SeriesInfo, onBought: () => void | Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [closed, setClosed] = useState(false); // closed the checkout without paying

  const buy = async () => {
    setBusy(true);
    setMessage('');
    try {
      if (!(await loadRazorpay())) throw new Error('Could not load Razorpay checkout. Check your connection.');
      const res = await fetch('/api/exams/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seriesId: s.id }),
      });
      if (res.status === 401) {
        // Signed out (public capsule pages): the capsule's own page asks for sign-up, then shows this button again.
        window.location.assign(`/exams/${s.id}/unlock`);
        return;
      }
      const order = await res.json();
      if (!res.ok) throw new Error(order.error || 'Could not start the payment');
      const email = (await createClient().auth.getUser()).data.user?.email;
      const checkout = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        ...razorpayAppOptions(),
        amount: order.amount,
        currency: order.currency,
        name: 'SSB Arena',
        description: `${s.short} Capsule + SSB Pack till exam`,
        prefill: !email ? {} : isPhoneLogin(email) ? { contact: email.split('@')[0] } : { email },
        theme: { color: '#F59E0B' },
        notes: utmNotes(),
        modal: { ondismiss: () => { setBusy(false); setClosed(true); } },
        handler: async (response: any) => {
          setClosed(false);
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

  return { buy, busy, message, closed };
}

/** Shown after someone closes a capsule's checkout: Pro is the smaller way in. */
export function ProInstead() {
  return (
    <p className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-slate-200">
      Want to start smaller? <Link href="/?buy=pro" className="font-black text-amber-400 underline">Pro at ₹{PRO_PRICE_INR} a month</Link> opens
      every capsule and all SSB tests while it is active.
    </p>
  );
}

export const canBuySeries = (s: SeriesInfo) => !s.owned && seriesOpen(s) && s.tests.some((t) => !t.is_free);

/** `openOnly`: the card only opens the capsule; buying happens inside it. */
export function SeriesCard({ s, detail = true, openOnly = false, onBought }: { s: SeriesInfo; detail?: boolean; openOnly?: boolean; onBought?: () => void | Promise<void> }) {
  const [more, setMore] = useState(false);
  const { buy, busy, message, closed } = useBuySeries(s, onBought || (() => {}));
  // Chapter-wise sets are counted on their own line, not as full mock tests.
  const full = s.tests.filter((t) => !isChapterTest(t));
  const chapterSets = s.tests.length - full.length;
  const papers = Array.from(new Set(full.map((t) => t.paper)));
  const free = full.filter((t) => t.is_free).length;
  const canBuy = canBuySeries(s);

  return (
    <article className="w-full flex flex-col rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 shadow-xl shadow-black/30 hover:border-amber-500/40 transition-colors">
      <div className="relative h-52 sm:h-56 overflow-hidden group">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={s.image}
          alt={`${s.short} exam centre`}
          onError={(e) => {
            if (!e.currentTarget.src.endsWith(FALLBACK_EXAM_IMAGE)) e.currentTarget.src = FALLBACK_EXAM_IMAGE;
          }}
          className="absolute inset-0 w-full h-full object-cover object-center scale-105 group-hover:scale-110 transition-transform duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/55 to-slate-950/20" />
        <div className="absolute inset-0 bg-gradient-to-br from-amber-500/20 via-transparent to-transparent mix-blend-soft-light" />
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
          {/* The ribbon takes this corner when the capsule has one. */}
          {s.ribbon ? (
            <span />
          ) : (
            <span className="w-11 h-11 rounded-full bg-slate-950/70 backdrop-blur-md border border-amber-400/40 flex items-center justify-center shadow-lg shadow-black/40">
              <GraduationCap className="w-5 h-5 text-amber-400" />
            </span>
          )}
          <span className="px-2.5 py-1 rounded-full bg-slate-950/70 backdrop-blur-md border border-emerald-400/30 text-[11px] font-bold text-emerald-400 flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 fill-emerald-400" /> SSB Pack FREE
          </span>
        </div>
        {s.ribbon && (
          <span className="absolute top-7 -left-10 w-40 -rotate-45 py-1.5 text-center text-[11px] font-black uppercase tracking-wide text-white bg-gradient-to-r from-red-700 via-red-600 to-red-700 border-y border-red-300/40 shadow-lg shadow-black/50 pointer-events-none">
            {s.ribbon}
          </span>
        )}
        <div className="absolute bottom-0 inset-x-0 p-4">
          <p className="text-[10px] font-black tracking-[0.2em] text-amber-400 uppercase">Written Exam • Capsule</p>
          <h3 className="mt-1 text-lg font-black text-white leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">{s.title}</h3>
          <p className="mt-1 text-xs font-semibold text-slate-300">
            {full.length} Full Tests{chapterSets ? ` + ${chapterSets} Chapter Sets` : ''} · Exam {examDay(s.examDate)}
          </p>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-amber-400/60 to-transparent" />
      </div>

      <div className="px-4 pb-4 pt-1 flex-1 flex flex-col">
        <p className="py-2.5 border-y border-slate-800 text-xs font-semibold text-sky-400 flex items-center gap-2">
          <Languages className="w-4 h-4" /> {s.language}
        </p>
        {s.note && <p className="pt-3 text-xs font-bold text-amber-300">{s.note}</p>}
        {detail && Boolean(s.prep) && (
          <div className="pt-3 space-y-1">
            <p className="flex justify-between text-xs font-bold text-slate-300"><span>Your preparation</span><span className="text-amber-400">{s.prep}%</span></p>
            <PrepMeter percent={s.prep!} />
          </div>
        )}
        <ul className="py-3 space-y-1.5 text-xs text-slate-300 list-disc pl-4">
          {papers.map((p) => (
            <li key={p}>
              {full.filter((t) => t.paper === p).length} {p} Mock Tests
            </li>
          ))}
          {free > 0 && <li className="text-emerald-400 font-semibold">{free} free tests to try</li>}
          {!s.tests.length && <li>Tests are being added</li>}
          {chapterSets > 0 && <li>{chapterSets} chapter-wise practice sets</li>}
          {more && full.map((t) => <li key={t.id}>{t.title}</li>)}
        </ul>

        <div className="mt-auto rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs space-y-1.5">
          <p className="flex justify-between gap-2 text-slate-300">
            <span>Written exam capsule (till exam)</span>
            <span className="font-black text-white">₹{s.priceInr}</span>
          </p>
          <p className="flex justify-between gap-2 text-slate-300">
            <span>SSB Arena SSB Pack ({s.ssbMonths} months)</span>
            <span className="whitespace-nowrap">
              <s className="text-slate-500 mr-1.5">₹{s.ssbValueInr}</s>
              <span className="font-black text-emerald-400">₹0 FREE</span>
            </span>
          </p>
          {'bonusGuide' in s && s.bonusGuide && (
            <p className="flex justify-between gap-2 text-slate-300">
              {s.owned ? (
                <a href={NDA2_GUIDE_PATH} className="underline decoration-amber-500/60 hover:text-amber-300">
                  NDA 2 2027 Class 11 plan (PDF + mentor chat): open
                </a>
              ) : (
                <span>NDA 2 2027 Class 11 plan (PDF + mentor chat)</span>
              )}
              <span className="whitespace-nowrap">
                <s className="text-slate-500 mr-1.5">₹{NDA2_GUIDE_PRICE_INR}</s>
                <span className="font-black text-emerald-400">₹0 FREE</span>
              </span>
            </p>
          )}
        </div>

        {message && (
          <p role="status" className="mt-3 p-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-amber-300">
            {message}
          </p>
        )}

        {closed && canBuy && <ProInstead />}

        <div className="mt-3 space-y-2">
          {canBuy && !openOnly && (
            <button
              type="button"
              onClick={buy}
              disabled={busy}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black disabled:opacity-50"
            >
              {busy ? 'Opening Razorpay...' : `Buy Now ₹${s.priceInr}`}
            </button>
          )}
          {!s.owned && !canBuy && (
            <p className="text-center text-xs font-bold text-slate-400">
              {seriesOpen(s) ? 'Full tests coming soon' : 'Sales closed'}
            </p>
          )}
          {detail && (
            <div className="flex gap-2">
              <Link
                href={`/exams/${s.id}`}
                className={`flex-1 text-center py-2.5 rounded-xl text-sm font-black ${
                  s.owned || openOnly ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-white'
                }`}
              >
                {s.owned || openOnly ? 'Open Capsule' : 'View Capsule'}
              </Link>
              <button
                type="button"
                onClick={() => setMore(!more)}
                aria-expanded={more}
                aria-label={more ? 'Hide test list' : 'Show test list'}
                className="w-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 font-black"
              >
                {more ? '−' : '+'}
              </button>
            </div>
          )}
          {canBuy && !openOnly && (
            <p className="text-[11px] text-slate-500 text-center flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Secured by Razorpay • One-time payment, no auto-renewal
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

export function useSeries() {
  const [series, setSeries] = useState<SeriesInfo[] | null>(null);
  const [error, setError] = useState('');
  const load = async () => {
    try {
      const res = await fetch('/api/exams', { cache: 'no-store' });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setSeries(d.series);
      setError('');
    } catch (e: any) {
      setError(e.message || 'Could not load the capsules.');
    }
  };
  useEffect(() => {
    load();
  }, []);
  return { series, error, reload: load };
}

export function ExamSection() {
  const { series, error, reload } = useSeries();
  const visible = (series || []).filter((s) => s.owned || seriesOpen(s));
  const track = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  // Which arrows to show: none at the start or end of the row.
  const update = () => {
    const el = track.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  };
  useEffect(update, [visible.length]);
  const move = (dir: 1 | -1) => {
    const el = track.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (el) el.scrollBy({ left: dir * ((card?.offsetWidth || el.clientWidth) + 16), behavior: 'smooth' });
  };

  return (
    <section className="space-y-3">
      <UnpaidCapsule series={visible} />
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-lg font-black text-white">Exam Capsules</h2>
        {visible.length > 1 && (
          <div className="flex gap-2">
            {([[-1, ChevronLeft, 'Previous capsule', edge.start], [1, ChevronRight, 'Next capsule', edge.end]] as const).map(([dir, Icon, label, off]) => (
              <button
                key={dir}
                type="button"
                onClick={() => move(dir)}
                disabled={off}
                aria-label={label}
                className="w-9 h-9 rounded-full bg-slate-900 border border-slate-700 text-amber-400 flex items-center justify-center hover:border-amber-400 disabled:opacity-30"
              >
                <Icon className="w-5 h-5" />
              </button>
            ))}
          </div>
        )}
      </div>
      {error && (
        <p className="text-xs text-red-300">
          {error} <button type="button" onClick={reload} className="underline font-bold">Retry</button>
        </p>
      )}
      {!series && !error && <p className="text-xs text-slate-400">Loading capsules…</p>}
      {series && !visible.length && <p className="text-xs text-slate-400">New capsules coming soon.</p>}
      {/* A swipeable row: one card and a peek of the next on phones, more on wider screens. */}
      <div
        ref={track}
        onScroll={update}
        className="-mx-4 px-4 flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-px-4 scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {visible.map((s) => (
          <div key={s.id} className="snap-start shrink-0 w-[85%] sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.667rem)] flex">
            <SeriesCard s={s} onBought={reload} />
          </div>
        ))}
      </div>
      {visible.length > 1 && <p className="text-center text-[11px] text-slate-500 sm:hidden">Swipe to see all {visible.length} capsules</p>}
    </section>
  );
}
