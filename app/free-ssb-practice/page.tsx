import type { Metadata } from 'next';
import Link from 'next/link';
import { SeoShell } from '@/components/seo/SeoShell';
import { istDayNumber, istDateLabel, watForDay, oirForDay } from '@/lib/seo';

export const revalidate = 1800;

const PATH = '/free-ssb-practice';

export const metadata: Metadata = {
  title: 'Free SSB Practice Daily — WAT, SRT, OIR and NDA/CDS 2027 Info | SSB Arena',
  description:
    'Free daily SSB interview practice: WAT word of the day, five SRT situations, an OIR question with answer, plus NDA and CDS 2027 exam dates, cutoffs and the list of SSB centres.',
  alternates: { canonical: PATH },
  openGraph: {
    title: 'Free daily SSB practice — SSB Arena',
    description: 'WAT, SRT and OIR practice every day, plus NDA and CDS 2027 dates and cutoffs.',
    url: PATH,
    type: 'website',
  },
};

export default function FreePracticeHub() {
  const day = istDayNumber();
  const word = watForDay(day)[0];
  const oir = oirForDay(day);

  const cards = [
    { href: '/wat-practice-today', title: 'WAT word of the day', text: `Today: “${word}”. Plus a 10-word timed drill.` },
    { href: '/srt-practice-today', title: 'SRT: 5 situations a day', text: 'Answer at the real 30-second pace.' },
    { href: '/oir-question-of-the-day', title: 'OIR question of the day', text: `Today: ${oir.category}. Answer and explanation included.` },
    { href: '/nda-exam-2027', title: 'NDA 2027 dates and cutoffs', text: 'NDA 1 and NDA 2 2027 dates, vacancies and past cutoffs.' },
    { href: '/cds-exam-2027', title: 'CDS 2027 dates and cutoffs', text: 'CDS 1 and CDS 2 2027 dates, vacancies and past cutoffs.' },
    { href: '/ssb-centres', title: 'List of SSB centres', text: 'Army, Navy and Air Force selection boards and where they are.' },
  ];

  return (
    <SeoShell path={PATH} crumb="Free SSB practice">
      <section className="space-y-3">
        <p className="text-xs text-slate-400">{istDateLabel(day)}</p>
        <h1 className="text-3xl font-black text-white">Free SSB practice, every day</h1>
        <p className="text-slate-300">
          New WAT, SRT and OIR practice every day at midnight India time, and up-to-date NDA and CDS 2027 exam
          information. No sign-up needed.
        </p>
      </section>
      <ul className="grid sm:grid-cols-2 gap-3">
        {cards.map((c) => (
          <li key={c.href}>
            <Link
              href={c.href}
              className="block h-full rounded-2xl border border-slate-800 bg-slate-900/60 p-5 hover:border-amber-500/60"
            >
              <h2 className="font-bold text-white">{c.title}</h2>
              <p className="mt-1 text-sm text-slate-400">{c.text}</p>
            </Link>
          </li>
        ))}
      </ul>
    </SeoShell>
  );
}
