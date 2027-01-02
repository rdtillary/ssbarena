import { PASS_MONTHS, PASS_PRICE_INR, PRO_PERIOD_DAYS, PRO_PRICE_INR, LIFETIME_PRICE_INR } from '@/lib/pricing';
import { EXAM_SERIES } from '@/lib/exams';
import { PACKS } from '@/lib/packs';

export default function PricingPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12 space-y-6">
      <h1 className="text-2xl font-black text-white">Pricing — SSB Arena</h1>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
          <h2 className="text-lg font-bold text-white">Free Starter Tier — ₹0</h2>
          <p className="text-xs text-slate-400">2 Full PPDT Timed Simulations + 1 OIR Speed Drill Set.</p>
        </div>
        <div className="p-5 rounded-2xl bg-slate-900 border border-amber-500/50 space-y-2">
          <h2 className="text-lg font-bold text-amber-400">Pro Subscription — ₹{PRO_PRICE_INR} per month</h2>
          <p className="text-xs text-slate-300">
            Full access to all PPDT scenarios and recommended responses, voice narration
            storage, OLQ analysis, all OIR sets, TAT mocks, WAT and SRT sets, and unlimited
            Lecturette practice. Billed every month via UPI AutoPay or card
            until you cancel. Cancel any time from the Pro screen on the website; you keep access
            until the end of the month you have paid for.
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-slate-900 border border-amber-500/50 space-y-2">
          <h2 className="text-lg font-bold text-amber-400">{PASS_MONTHS}-Month Pass — ₹{PASS_PRICE_INR} one-time</h2>
          <p className="text-xs text-slate-300">
            Everything in the Pro Subscription for {PASS_MONTHS * PRO_PERIOD_DAYS} days, paid once. No autopay and no
            renewal. If you already have autopay, it is stopped when you buy the pass.
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-slate-900 border border-amber-500/50 space-y-2">
          <h2 className="text-lg font-bold text-amber-400">Lifetime Pass — ₹{LIFETIME_PRICE_INR} one-time</h2>
          <p className="text-xs text-slate-300">
            Everything in Pro with lifetime access and no renewals, plus a personal mentor who is a
            recommended candidate, till you become an officer. Selection is not guaranteed.
          </p>
        </div>
        {PACKS.map((p) => (
          <div key={p.id} className="p-5 rounded-2xl bg-slate-900 border border-amber-500/50 space-y-2">
            <h2 className="text-lg font-bold text-amber-400">{p.title} — ₹{p.priceInr} one-time</h2>
            <p className="text-xs text-slate-300">
              A {p.days}-day course of {p.minutesPerDay} minutes a day: vocabulary, speaking drills,
              grammar workouts and interview practice. Day 1 is free to try. One-time payment with no
              auto-renewal and lifetime access to the course content. Practice material only; selection is
              not guaranteed.
            </p>
          </div>
        ))}
        {EXAM_SERIES.map((s) => (
          <div key={s.id} className="p-5 rounded-2xl bg-slate-900 border border-amber-500/50 space-y-2">
            <h2 className="text-lg font-bold text-amber-400">{s.short} Capsule — ₹{s.priceInr} one-time</h2>
            <p className="text-xs text-slate-300">
              {s.note ? `${s.note} ` : ''}Timed written mock tests plus the SSB Pack (Pro features) at no extra cost, both until the end
              of the exam day, {s.examDate}. No auto-renewal. The Lifetime Pass mentor is not included.
            </p>
          </div>
        ))}
      </div>
    </main>
  );
}
