import type { Metadata } from 'next';
import { SeoShell, Faqs, faqJsonLd } from '@/components/seo/SeoShell';
import { OirDaily } from '@/components/seo/OirDaily';
import { istDayNumber, istDateLabel, oirForDay } from '@/lib/seo';

export const revalidate = 1800;

const PATH = '/oir-question-of-the-day';

export const metadata: Metadata = {
  title: 'OIR Question of the Day — Free SSB OIR Test Practice with Answer | SSB Arena',
  description:
    'A new SSB Officer Intelligence Rating (OIR) reasoning question every day with the answer and explanation. Free OIR practice for NDA, CDS, AFCAT and TES SSB screening.',
  alternates: { canonical: PATH },
  openGraph: {
    title: 'OIR question of the day — free SSB practice',
    description: 'A new SSB OIR reasoning question every day, with the answer and explanation.',
    url: PATH,
    type: 'website',
  },
};

const FAQS = [
  {
    q: 'What is the OIR test in SSB?',
    a: 'The Officer Intelligence Rating test is the first test on Day 1 of the SSB interview. It has verbal and non-verbal reasoning questions and, together with PPDT, decides who is screened in.',
  },
  {
    q: 'How many questions are in the OIR test?',
    a: 'Usually two tests of about 40 to 50 questions each, with around 30 minutes per test. That leaves roughly 40 seconds a question, so speed matters.',
  },
  {
    q: 'What topics come in OIR?',
    a: 'Series, analogies, odd one out, coding-decoding, directions, blood relations, ranking, clocks and calendars, simple arithmetic, and figure-based questions.',
  },
];

export default function OirTodayPage() {
  const day = istDayNumber();
  const q = oirForDay(day);
  const yesterday = oirForDay(day - 1);

  return (
    <SeoShell path={PATH} crumb="OIR question of the day" jsonLd={[faqJsonLd(FAQS)]}>
      <section className="space-y-3">
        <p className="text-xs text-slate-400">{istDateLabel(day)}</p>
        <h1 className="text-3xl font-black text-white">SSB OIR question of the day</h1>
        <p className="text-slate-300">
          One new Officer Intelligence Rating question every day. Pick an answer to see if you got it right and why.
        </p>
      </section>

      <OirDaily q={q} />

      <section className="space-y-2 rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
        <h2 className="text-lg font-bold text-white">Yesterday&apos;s question</h2>
        <p className="text-slate-200 whitespace-pre-line">{yesterday.question_text}</p>
        <p className="text-sm text-slate-300">
          Answer: <strong className="text-emerald-400">{yesterday.options[yesterday.correct_index]}</strong>
          {yesterday.explanation ? ` — ${yesterday.explanation}` : ''}
        </p>
      </section>

      <Faqs faqs={FAQS} />
    </SeoShell>
  );
}
