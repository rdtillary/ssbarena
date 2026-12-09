import type { Metadata } from 'next';
import { SeoShell, Faqs, faqJsonLd } from '@/components/seo/SeoShell';
import { SrtDrill } from '@/components/seo/SrtDrill';
import { istDayNumber, istDateLabel, srtForDay } from '@/lib/seo';

export const revalidate = 1800;

const PATH = '/srt-practice-today';

export const metadata: Metadata = {
  title: 'SRT Practice Today — 5 Free SSB Situation Reaction Test Questions | SSB Arena',
  description:
    'Five new SSB Situation Reaction Test situations every day with a real-pace timer. Free SRT practice for NDA, CDS, AFCAT and TES SSB interviews, no sign-up needed.',
  alternates: { canonical: PATH },
  openGraph: {
    title: 'SRT practice today — 5 free SSB situations',
    description: 'Five new Situation Reaction Test situations every day, with a real-pace timer.',
    url: PATH,
    type: 'website',
  },
};

const FAQS = [
  {
    q: 'How many situations are in the SSB SRT?',
    a: 'The Situation Reaction Test usually has 60 situations to be answered in 30 minutes, about 30 seconds per situation.',
  },
  {
    q: 'How should I write SRT responses?',
    a: 'Write the actions you would take, in order, in short phrases. Show that you solve the problem, help others and stay calm, but keep it realistic. Avoid one-word answers and hero stories.',
  },
  {
    q: 'Do I have to finish all 60 situations?',
    a: 'Try to. Assessors look at your reactions across the whole set, so a fast, honest pace matters more than perfect wording.',
  },
];

export default function SrtTodayPage() {
  const day = istDayNumber();
  const situations = srtForDay(day);

  return (
    <SeoShell path={PATH} crumb="SRT situations of the day" jsonLd={[faqJsonLd(FAQS)]}>
      <section className="space-y-3">
        <p className="text-xs text-slate-400">{istDateLabel(day)}</p>
        <h1 className="text-3xl font-black text-white">SSB SRT practice: today&apos;s 5 situations</h1>
        <p className="text-slate-300">
          Five new Situation Reaction Test situations every day. Start the timer and answer at the real test&apos;s
          pace of 30 seconds a situation.
        </p>
      </section>

      <SrtDrill situations={situations} />

      <section className="space-y-2 text-sm text-slate-300">
        <h2 className="text-xl font-bold text-white">What assessors look for in SRT</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Practical action first: what you do in the next few minutes, then what follows.</li>
          <li>Responsibility and concern for others, without ignoring your own duty.</li>
          <li>Calm, resourceful reactions that are believable for someone your age.</li>
        </ul>
      </section>

      <Faqs faqs={FAQS} />
    </SeoShell>
  );
}
