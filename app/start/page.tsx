import type { Metadata } from 'next';
import Link from 'next/link';
import { Play, Timer, PenLine, MessageSquareText, Image as ImageIcon, Instagram, Check } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { StudentCounter } from '@/components/home/StudentCounter';
import { PRO_PRICE_INR } from '@/lib/pricing';
import { InAppHint } from './InAppHint';

// Link-in-bio and ManyChat DM landing page. Public (no sign-in needed to read it).
// Share it with UTM tags so Admin > Analytics can tell which reel or keyword brought people:
//   /start?t=ppdt&utm_source=instagram&utm_medium=dm&utm_campaign=ppdt&utm_content=lalit-day12
// ?t= picks the test shown first: ppdt (default), oir, wat, srt, tat.

export const metadata: Metadata = {
  title: 'Free SSB Practice — PPDT, OIR, WAT, SRT | SSB Arena',
  description:
    'Free PPDT with a real 30-second picture, story writing and 1-minute narration scored on OLQs. Plus free OIR, WAT, SRT and TAT sets. Made for NDA, CDS, AFCAT and TES aspirants.',
  openGraph: {
    title: 'Free PPDT test with OLQ score — SSB Arena',
    description: 'Real 30-second picture, story writing, 1-minute narration and an OLQ report. Free.',
    images: ['/hero-parade.jpg'],
  },
};

type TestKey = 'ppdt' | 'oir' | 'wat' | 'srt' | 'tat';

const TESTS: Record<TestKey, { href: string; title: string; line: string; cta: string; icon: typeof Play }> = {
  ppdt: {
    href: '/ppdt/1',
    title: 'Free PPDT test',
    line: '30-second hazy picture, 4 minutes to write, 1 minute to narrate out loud. You get an OLQ score and what to fix.',
    cta: 'Start free PPDT',
    icon: Play,
  },
  oir: {
    href: '/oir/m1',
    title: 'Free OIR mock test',
    line: '40 verbal and figure reasoning questions (series, dice, mirror images, paper folding) in 25 minutes. See your score and every answer explained.',
    cta: 'Start OIR test',
    icon: Timer,
  },
  wat: {
    href: '/wat/1',
    title: 'WAT: 60 words',
    line: '15 seconds a word, like the real test. Write the first positive thought that comes to you.',
    cta: 'Start WAT set 1',
    icon: PenLine,
  },
  srt: {
    href: '/srt/1',
    title: 'SRT: 60 situations',
    line: '30 minutes for 60 situations. Practise quick, practical reactions.',
    cta: 'Start SRT set 1',
    icon: MessageSquareText,
  },
  tat: {
    href: '/tat/1',
    title: 'TAT: 12 pictures',
    line: 'Eleven pictures and one blank slide, 30 seconds to see and 4 minutes to write each story.',
    cta: 'Start TAT set 1',
    icon: ImageIcon,
  },
};

export default function StartPage({ searchParams }: { searchParams: { t?: string } }) {
  const pick = String(searchParams?.t || '').toLowerCase();
  const first: TestKey = pick in TESTS ? (pick as TestKey) : 'ppdt';
  const main = TESTS[first];
  const rest = (Object.keys(TESTS) as TestKey[]).filter((k) => k !== first);
  const MainIcon = main.icon;

  return (
    <main className="max-w-md mx-auto px-4 pt-6 pb-12 space-y-5">
      <div className="flex justify-center">
        <Logo compact />
      </div>
      <div className="flex justify-center">
        <StudentCounter />
      </div>

      <section className="relative isolate overflow-hidden p-5 rounded-2xl border border-amber-500/40 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950">
        <div aria-hidden className="hero-photo absolute inset-0 -z-10 opacity-40" />
        <span className="inline-block px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 text-[11px] font-bold">
          FREE • NO CARD NEEDED
        </span>
        <h1 className="mt-3 text-2xl font-black text-white leading-tight">{main.title}</h1>
        <p className="mt-2 text-sm text-slate-300">{main.line}</p>
        <Link
          href={main.href}
          className="mt-4 w-full px-5 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base flex items-center justify-center gap-2"
        >
          <MainIcon className="w-5 h-5" /> {main.cta}
        </Link>
        <p className="mt-2 text-center text-[11px] text-slate-400">Sign up with your mobile number in 20 seconds.</p>
      </section>

      <InAppHint />

      <section className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-400">More free practice</h2>
        {rest.map((k) => {
          const t = TESTS[k];
          const Icon = t.icon;
          return (
            <Link
              key={k}
              href={t.href}
              className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700"
            >
              <span className="w-9 h-9 rounded-lg bg-slate-800 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-amber-400" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-white">{t.title}</span>
                <span className="block text-xs text-slate-400 truncate">{t.line}</span>
              </span>
            </Link>
          );
        })}
      </section>

      <section className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
        <h2 className="text-sm font-black text-white">Want every set?</h2>
        <ul className="space-y-1.5 text-xs text-slate-300">
          {[
            'All PPDT pictures with recommended stories',
            'All OIR, WAT, SRT and TAT sets',
            'OLQ analysis of every attempt, plus Lecturette',
          ].map((x) => (
            <li key={x} className="flex gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /> {x}
            </li>
          ))}
        </ul>
        <p className="text-xs text-slate-400">
          SSB Pack: <b className="text-amber-400">₹{PRO_PRICE_INR}/month</b>. Try the free sets first.
        </p>
      </section>

      <a
        href="https://www.instagram.com/ssb.arena/"
        className="flex items-center justify-center gap-2 text-xs font-bold text-slate-300"
      >
        <Instagram className="w-4 h-4" /> Watch Lalit ki SSB on @ssb.arena
      </a>
    </main>
  );
}
