'use client';

import React from 'react';
import { CalendarCheck, Check, Crown, Gift, Mic, GraduationCap, Sparkles } from 'lucide-react';
import { giftOffer, useGift } from '@/components/shop/useGift';
import { PASS_MONTHS, PASS_PRICE_INR, PRO_PRICE_INR, LIFETIME_PRICE_INR, CAPSULE_FROM_PRICE_INR } from '@/lib/pricing';

interface Props {
  onMonthly: () => void;
  onPass: () => void;
  onLifetime: () => void;
  onCapsules: () => void;
}

type Plan = {
  key: string;
  icon: React.ReactNode;
  name: string;
  price: string;
  per: string;
  points: string[];
  cta: string;
  onClick: () => void;
  featured?: boolean;
};

/** The plans side by side. Shown on the home page to users without Pro. */
export function PlansSection({ onMonthly, onPass, onLifetime, onCapsules }: Props) {
  const giftLeft = useGift()?.left || 0;
  const plans: Plan[] = [
    {
      key: 'ssb',
      icon: <Mic className="w-5 h-5" />,
      name: 'SSB Pack',
      price: `₹${PRO_PRICE_INR}`,
      per: '/ month',
      points: [
        'Every PPDT picture & OIR set',
        'All TAT, WAT, SRT, CSSS & OPAM mocks',
        'Lecturette with spoken feedback',
        '15-OLQ report on your stories',
        'Every exam capsule while subscribed',
      ],
      cta: 'Start SSB Pack',
      onClick: onMonthly,
      featured: true,
    },
    {
      key: 'pass',
      icon: <CalendarCheck className="w-5 h-5" />,
      name: `${PASS_MONTHS}-Month Pass`,
      price: `₹${PASS_PRICE_INR}`,
      per: `for ${PASS_MONTHS} months`,
      points: [
        'Everything in the SSB Pack',
        'Every exam capsule for those months',
        'Pay once, no autopay',
        'Made for an SSB in the next 3 months',
      ],
      cta: `Get ${PASS_MONTHS} months`,
      onClick: onPass,
    },
    {
      key: 'lifetime',
      icon: <Crown className="w-5 h-5" />,
      name: 'Lifetime Pass',
      price: `₹${LIFETIME_PRICE_INR}`,
      per: 'one time',
      points: [
        'Everything on SSB Arena, forever',
        'Every exam capsule, now and future',
        'A recommended candidate as your mentor',
        'No renewals, no autopay',
      ],
      cta: 'Get Lifetime Pass',
      onClick: onLifetime,
    },
    {
      key: 'capsule',
      icon: <GraduationCap className="w-5 h-5" />,
      name: 'Exam Capsule',
      price: `₹${CAPSULE_FROM_PRICE_INR}`,
      per: 'from, per exam',
      points: [
        'PYQ, chapter-wise & mini mock tests',
        'Built for one exam: NDA, CDS & more',
        'SSB Pack free till that exam',
        'Hindi & English',
      ],
      cta: 'See capsules',
      onClick: onCapsules,
    },
  ];

  return (
    <section id="plans" aria-labelledby="plans-title" className="scroll-mt-20 space-y-4">
      <div className="text-center max-w-xl mx-auto">
        <p className="text-xs font-bold tracking-[0.18em] text-amber-400 uppercase">Plans</p>
        <h2 id="plans-title" className="mt-1 text-2xl sm:text-3xl font-black text-white">
          Practise more. Walk in ready.
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Every drill has free sets. Try them first and upgrade only when you want more.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-4 items-stretch pt-3">
        {plans.map((p) => (
          <article
            key={p.key}
            className={`plan-card relative flex flex-col rounded-2xl p-5 border ${
              p.featured
                ? 'plan-card--featured border-amber-500/60 lg:-translate-y-2'
                : 'border-slate-800 bg-slate-900'
            }`}
          >
            {p.featured && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-amber-500 text-slate-950 text-xs font-black flex items-center gap-1 whitespace-nowrap">
                <Sparkles className="w-3.5 h-3.5" /> Best value
              </span>
            )}
            <div className="flex items-center gap-2 text-amber-400">
              {p.icon}
              <h3 className="text-base font-black text-white">{p.name}</h3>
            </div>
            <p className="mt-3 flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-white">{p.price}</span>
              <span className="text-sm text-slate-400">{p.per}</span>
            </p>
            {p.key === 'lifetime' && giftLeft > 0 && (
              <p className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-sm font-bold text-emerald-300">
                <Gift className="w-4 h-4 shrink-0" /> {giftOffer(giftLeft)}
              </p>
            )}
            <ul className="mt-4 space-y-2 flex-1">
              {p.points.map((pt) => (
                <li key={pt} className="flex gap-2 text-sm text-slate-300">
                  <Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-400" />
                  {pt}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={p.onClick}
              className={`mt-5 w-full py-3 rounded-xl text-sm font-black ${
                p.featured
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-slate-800 hover:bg-slate-700 text-white'
              }`}
            >
              {p.cta}
            </button>
          </article>
        ))}
      </div>
      <p className="text-center text-xs text-slate-500">
        Secure payment by Razorpay. The SSB Pack can be cancelled any time from your Pro button.
      </p>
    </section>
  );
}
