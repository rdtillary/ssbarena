import type { Metadata } from 'next';
import Link from 'next/link';
import { SeoShell, InfoTable, Faqs, faqJsonLd, SignUpCta } from '@/components/seo/SeoShell';
import { FACTS_CHECKED_ON, istDayNumber } from '@/lib/seo';
import { EXAM_SERIES } from '@/lib/exams';

export const revalidate = 21600; // the countdown changes daily

const PATH = '/nda-exam-2027';

export const metadata: Metadata = {
  title: 'NDA 2027 Exam Dates, Vacancies, Eligibility and Cutoffs (NDA 1 & 2) | SSB Arena',
  description:
    'NDA 1 2027 exam is on 11 April 2027 (apply by 22 December 2026, 394 vacancies). NDA 2 2027 is on 19 September 2027. Age limits, exam pattern and official NDA cutoffs of the last six exams.',
  alternates: { canonical: PATH },
  openGraph: {
    title: 'NDA 2027 exam dates, vacancies and cutoffs',
    description: 'NDA 1 2027 on 11 April 2027, NDA 2 2027 on 19 September 2027. Eligibility, pattern and past cutoffs.',
    url: PATH,
    type: 'article',
  },
};

const FAQS = [
  {
    q: 'When is the NDA 1 2027 exam?',
    a: 'UPSC has scheduled the NDA & NA (I) 2027 written exam for Sunday, 11 April 2027. Applications are open from 2 December to 22 December 2026 (6 PM) on upsconline.nic.in.',
  },
  {
    q: 'When is the NDA 2 2027 exam?',
    a: 'The UPSC calendar 2027 lists NDA & NA (II) 2027 for 19 September 2027, with the notification on 12 May 2027 and the last date to apply on 1 June 2027. These dates can change.',
  },
  {
    q: 'Who can apply for NDA 1 2027?',
    a: 'Unmarried men and women born between 1 July 2008 and 1 July 2011 (both days included) who have passed or are appearing in Class 12. The Air Force, Navy and Naval Academy wings need Physics, Chemistry and Mathematics in Class 12.',
  },
  {
    q: 'What was the NDA 1 2026 cutoff?',
    a: 'The official written cutoff for NDA 1 2026 was 207.83 out of 900 for men and 287.01 for women. The final cutoff after SSB was 577 out of 1800 for men and 649.18 for women.',
  },
  {
    q: 'How many marks is the NDA SSB interview?',
    a: 'The SSB interview carries 900 marks. With the 900-mark written exam, the final merit list is out of 1800.',
  },
];

const CUTOFFS: (string | number)[][] = [
  ['NDA 1 2026', '207.83 (men) / 287.01 (women)', '577.00 (men) / 649.18 (women)'],
  ['NDA 2 2025', '304.90 (men) / 358.84 (women)', '666.01 (men) / 737.40 (women)'],
  ['NDA 1 2025', '334', '699'],
  ['NDA 2 2024', '305', '673'],
  ['NDA 1 2024', '291', '654'],
  ['NDA 2 2023', '292', '656'],
];

function daysUntil(isoDate: string) {
  const target = Math.floor(new Date(`${isoDate}T00:00:00+05:30`).getTime() / 86_400_000 + 330 / 1440);
  return target - istDayNumber();
}

export default function Nda2027Page() {
  const nda1 = EXAM_SERIES.find((s) => s.id === 'nda-1-2027');
  const left = daysUntil('2027-04-11');

  return (
    <SeoShell path={PATH} crumb="NDA 2027" jsonLd={[faqJsonLd(FAQS)]}>
      <section className="space-y-3">
        <h1 className="text-3xl font-black text-white">NDA 2027: exam dates, vacancies, eligibility and cutoffs</h1>
        <p className="text-slate-300">
          The NDA 1 2027 notification is out. The written exam is on <strong className="text-white">11 April 2027</strong>
          {left > 0 ? (
            <>
              , <strong className="text-amber-400">{left} days</strong> from today
            </>
          ) : null}
          . Apply by <strong className="text-white">22 December 2026, 6 PM</strong> on upsconline.nic.in.
        </p>
        <p className="text-xs text-slate-500">
          Checked against UPSC notices on {FACTS_CHECKED_ON}. Always confirm on{' '}
          <a href="https://upsc.gov.in" className="underline hover:text-amber-400" rel="noopener" target="_blank">
            upsc.gov.in
          </a>{' '}
          before you apply.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">NDA 2027 important dates</h2>
        <InfoTable
          head={['Exam', 'Notification', 'Last date to apply', 'Written exam']}
          rows={[
            ['NDA & NA (I) 2027', '2 Dec 2026', '22 Dec 2026, 6 PM', '11 Apr 2027 (Sunday)'],
            ['NDA & NA (II) 2027', '12 May 2027 (tentative)', '1 Jun 2027 (tentative)', '19 Sep 2027 (tentative)'],
          ]}
        />
        <p className="text-xs text-slate-500">NDA 2 2027 dates are from the UPSC calendar 2027 and can change.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">NDA 1 2027 vacancies: 394</h2>
        <InfoTable
          head={['Wing', 'Total', 'Men', 'Women']}
          rows={[
            ['Army', 208, 198, 10],
            ['Navy', 42, 37, 5],
            ['Air Force (Flying, Ground Duty Tech and Non-Tech)', 120, 114, 6],
            ['Naval Academy (10+2 Cadet Entry)', 24, 21, 3],
            ['Total', 394, 370, 24],
          ]}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">Eligibility for NDA 1 2027</h2>
        <ul className="list-disc pl-5 space-y-1 text-slate-300 text-sm">
          <li>Born between 1 July 2008 and 1 July 2011, both dates included.</li>
          <li>Unmarried men and women.</li>
          <li>Army wing: Class 12 pass (or appearing) in any stream.</li>
          <li>Air Force, Navy and Naval Academy: Class 12 with Physics, Chemistry and Mathematics.</li>
          <li>Fee ₹100. SC/ST candidates and all women are exempt.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">NDA exam pattern</h2>
        <InfoTable
          head={['Stage', 'Marks', 'Time']}
          rows={[
            ['Paper 1: Mathematics', 300, '2.5 hours'],
            ['Paper 2: General Ability Test (English 200 + GK 400)', 600, '2.5 hours'],
            ['SSB interview (5 days)', 900, '—'],
            ['Total', 1800, ''],
          ]}
        />
        <p className="text-sm text-slate-400">Wrong answers in the written papers carry a penalty of one third of the marks for that question.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">NDA cutoffs of the last six exams</h2>
        <InfoTable head={['Exam', 'Written cutoff (out of 900)', 'Final cutoff (out of 1800)']} rows={CUTOFFS} />
        <p className="text-xs text-slate-500">
          From UPSC&apos;s cutoff notices. Separate cutoffs for men and women started with NDA 2 2025.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">After the written exam: the SSB interview</h2>
        <p className="text-sm text-slate-300">
          Candidates who clear the written cutoff are called to a five-day SSB interview at one of the{' '}
          <Link href="/ssb-centres" className="text-amber-400 underline">SSB centres</Link>. Day 1 is screening: the{' '}
          <Link href="/oir-question-of-the-day" className="text-amber-400 underline">OIR test</Link> and PPDT. Most
          candidates are screened out here, so start practising early. Try the{' '}
          <Link href="/wat-practice-today" className="text-amber-400 underline">WAT</Link> and{' '}
          <Link href="/srt-practice-today" className="text-amber-400 underline">SRT</Link> drills too.
        </p>
      </section>

      {nda1 && (
        <SignUpCta
          title={`NDA 1 2027 capsule: ₹${nda1.priceInr}`}
          text="Timed NDA Maths and GAT mock tests, plus the SSB Pack (PPDT, OIR, WAT, SRT, TAT and more) until the end of exam day. Sign up free to see what is inside."
        />
      )}

      <Faqs faqs={FAQS} />
    </SeoShell>
  );
}
