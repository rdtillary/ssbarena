import type { Metadata } from 'next';
import { SeoShell, Faqs, faqJsonLd } from '@/components/seo/SeoShell';
import { WatDrill } from '@/components/seo/WatDrill';
import { istDayNumber, istDateLabel, watForDay } from '@/lib/seo';

export const revalidate = 1800; // the word changes at midnight IST

const PATH = '/wat-practice-today';

export const metadata: Metadata = {
  title: 'WAT Word of the Day — Free SSB Word Association Test Practice | SSB Arena',
  description:
    'A new SSB WAT word every day with a free 10-word timed drill at the real 15-second pace. Practise the Word Association Test for NDA, CDS, AFCAT and TES SSB interviews.',
  alternates: { canonical: PATH },
  openGraph: {
    title: 'WAT Word of the Day — free SSB practice',
    description: 'A new Word Association Test word every day, with a 15-second timed drill.',
    url: PATH,
    type: 'website',
  },
};

const FAQS = [
  {
    q: 'How many words are there in the SSB WAT?',
    a: 'The Word Association Test has 60 words shown one after another, each for 15 seconds. You write one sentence for each word.',
  },
  {
    q: 'What makes a good WAT response?',
    a: 'A short, natural sentence that shows a positive, practical outlook and an action or fact, not a lecture. Avoid "should", "must" and copying stock answers; assessors read your first thoughts.',
  },
  {
    q: 'Is this WAT practice free?',
    a: 'Yes. The word of the day and the 10-word drill are free and need no sign-up. Full 60-word sets are on SSB Arena after a free sign-up.',
  },
];

export default function WatTodayPage() {
  const day = istDayNumber();
  const words = watForDay(day);
  const recent = [1, 2, 3, 4, 5, 6].map((d) => ({ date: istDateLabel(day - d), word: watForDay(day - d)[0] }));

  return (
    <SeoShell path={PATH} crumb="WAT word of the day" jsonLd={[faqJsonLd(FAQS)]}>
      <section className="space-y-3">
        <p className="text-xs text-slate-400">{istDateLabel(day)}</p>
        <h1 className="text-3xl font-black text-white">SSB WAT word of the day</h1>
        <p className="text-slate-300">
          Today&apos;s word is <strong className="text-amber-400 text-xl">{words[0]}</strong>. Give yourself 15 seconds and
          write the first sentence that comes to mind. Then run the 10-word drill below at the real test&apos;s pace.
        </p>
      </section>

      <WatDrill words={words} />

      <section className="space-y-2 text-sm text-slate-300">
        <h2 className="text-xl font-bold text-white">How to answer WAT words</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Write what you would actually do or believe, in one simple sentence.</li>
          <li>Turn negative words around with action: for &quot;Fear&quot;, write how fear is faced, not a definition.</li>
          <li>Keep sentences short so you never miss a word. A blank costs more than a plain answer.</li>
          <li>Vary your subjects. Not every sentence should start with &quot;I&quot; or &quot;A soldier&quot;.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold text-white">Recent words of the day</h2>
        <ul className="grid sm:grid-cols-2 gap-2 text-sm">
          {recent.map((r) => (
            <li key={r.date} className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-2 flex justify-between">
              <span className="text-slate-400">{r.date}</span>
              <span className="font-bold text-slate-100">{r.word}</span>
            </li>
          ))}
        </ul>
      </section>

      <Faqs faqs={FAQS} />
    </SeoShell>
  );
}
