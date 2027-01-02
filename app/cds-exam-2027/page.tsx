import type { Metadata } from 'next';
import Link from 'next/link';
import { SeoShell, InfoTable, Faqs, faqJsonLd, SignUpCta } from '@/components/seo/SeoShell';
import { FACTS_CHECKED_ON, istDayNumber } from '@/lib/seo';
import { EXAM_SERIES } from '@/lib/exams';

export const revalidate = 21600;

const PATH = '/cds-exam-2027';

export const metadata: Metadata = {
  title: 'CDS 2027 Exam Dates, Vacancies, Age Limit and Cutoffs (CDS 1 & 2) | SSB Arena',
  description:
    'CDS 1 2027 exam is on 11 April 2027 (apply by 22 December 2026, 451 vacancies). CDS 2 2027 is on 19 September 2027. Age limits for IMA, INA, AFA and OTA, exam pattern and official CDS cutoffs.',
  alternates: { canonical: PATH },
  openGraph: {
    title: 'CDS 2027 exam dates, vacancies and cutoffs',
    description: 'CDS 1 2027 on 11 April 2027, CDS 2 2027 on 19 September 2027. Age limits, pattern and past cutoffs.',
    url: PATH,
    type: 'article',
  },
};

const FAQS = [
  {
    q: 'When is the CDS 1 2027 exam?',
    a: 'UPSC has scheduled CDS (I) 2027 for Sunday, 11 April 2027, the same day as NDA 1. Applications are open from 2 December to 22 December 2026 (6 PM) on upsconline.nic.in.',
  },
  {
    q: 'When is the CDS 2 2027 exam?',
    a: 'The UPSC calendar 2027 lists CDS (II) 2027 for 19 September 2027, with the notification on 12 May 2027 and the last date to apply on 1 June 2027. These dates can change.',
  },
  {
    q: 'What is the age limit for CDS 1 2027?',
    a: 'IMA and INA: born between 1 January 2004 and 1 January 2009. AFA: born between 1 January 2004 and 1 January 2008 (up to 26 years for DGCA commercial pilot licence holders). OTA: born between 1 January 2003 and 1 January 2009.',
  },
  {
    q: 'What was the CDS 2 2025 cutoff for IMA?',
    a: 'The official written cutoff for IMA in CDS 2 2025 was 124.11 out of 300, and the final cutoff after SSB was 249.61 out of 600.',
  },
  {
    q: 'How many marks is the SSB interview in CDS?',
    a: '300 marks for IMA, INA and AFA, and 200 marks for OTA.',
  },
];

function daysUntil(isoDate: string) {
  const target = Math.floor(new Date(`${isoDate}T00:00:00+05:30`).getTime() / 86_400_000 + 330 / 1440);
  return target - istDayNumber();
}

export default function Cds2027Page() {
  const cds1 = EXAM_SERIES.find((s) => s.id === 'cds-1-2027');
  const left = daysUntil('2027-04-11');

  return (
    <SeoShell path={PATH} crumb="CDS 2027" jsonLd={[faqJsonLd(FAQS)]}>
      <section className="space-y-3">
        <h1 className="text-3xl font-black text-white">CDS 2027: exam dates, vacancies, age limit and cutoffs</h1>
        <p className="text-slate-300">
          The CDS 1 2027 notification is out with 451 vacancies. The written exam is on{' '}
          <strong className="text-white">11 April 2027</strong>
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
        <h2 className="text-xl font-bold text-white">CDS 2027 important dates</h2>
        <InfoTable
          head={['Exam', 'Notification', 'Last date to apply', 'Written exam']}
          rows={[
            ['CDS (I) 2027', '2 Dec 2026', '22 Dec 2026, 6 PM', '11 Apr 2027 (Sunday)'],
            ['CDS (II) 2027', '12 May 2027 (tentative)', '1 Jun 2027 (tentative)', '19 Sep 2027 (tentative)'],
          ]}
        />
        <p className="text-xs text-slate-500">CDS 2 2027 dates are from the UPSC calendar 2027 and can change.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">CDS 1 2027 vacancies and age limits</h2>
        <InfoTable
          head={['Academy', 'Vacancies', 'Born between', 'Education']}
          rows={[
            ['Indian Military Academy (IMA), Dehradun', 100, '1 Jan 2004 – 1 Jan 2009', 'Any graduate'],
            ['Indian Naval Academy (INA), Ezhimala', 26, '1 Jan 2004 – 1 Jan 2009', 'B.E./B.Tech, or B.Sc. with Physics and Maths in Class 12'],
            ['Air Force Academy (AFA), Dundigal', 32, '1 Jan 2004 – 1 Jan 2008', 'Graduate with Physics and Maths in Class 12, or B.E./B.Tech'],
            ['Officers Training Academy (OTA), Chennai — men', 275, '1 Jan 2003 – 1 Jan 2009', 'Any graduate'],
            ['Officers Training Academy (OTA), Chennai — women', 18, '1 Jan 2003 – 1 Jan 2009', 'Any graduate'],
            ['Total', 451, '', ''],
          ]}
        />
        <p className="text-sm text-slate-400">
          Final-year students can apply. Fee ₹200; women and SC/ST candidates are exempt. Vacancies are tentative.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">CDS exam pattern</h2>
        <InfoTable
          head={['Paper', 'IMA, INA, AFA', 'OTA', 'Time']}
          rows={[
            ['English', 100, 100, '2 hours'],
            ['General Knowledge', 100, 100, '2 hours'],
            ['Elementary Mathematics', 100, '—', '2 hours'],
            ['SSB interview', 300, 200, '5 days'],
            ['Total', 600, 400, ''],
          ]}
        />
        <p className="text-sm text-slate-400">Each wrong answer costs one third of the marks for that question.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">CDS cutoffs (men), last four exams</h2>
        <InfoTable
          head={['Exam', 'IMA', 'INA', 'AFA', 'OTA (men)']}
          rows={[
            ['CDS 2 2025 written', '124.11', '109.23', '132.51', '80.01'],
            ['CDS 2 2025 final', '249.61', '238.50', '263.67', '162.84'],
            ['CDS 1 2025 written', '120', '104', '128', '81'],
            ['CDS 1 2025 final', '243', '230', '253', '163'],
            ['CDS 2 2024 written', '117', '90', '126', '81'],
            ['CDS 2 2024 final', '241', '220', '248', '161'],
            ['CDS 1 2024 written', '120', '100', '128', '87'],
            ['CDS 1 2024 final', '244', '230', '250', '168'],
          ]}
        />
        <p className="text-xs text-slate-500">
          Written cutoffs are out of 300 (OTA out of 200). Final cutoffs are out of 600 (OTA out of 400). From
          UPSC&apos;s cutoff notices.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">After the written exam: the SSB interview</h2>
        <p className="text-sm text-slate-300">
          Clearing the written cutoff gets you a five-day SSB interview at one of the{' '}
          <Link href="/ssb-centres" className="text-amber-400 underline">SSB centres</Link>. Screening on Day 1 (the{' '}
          <Link href="/oir-question-of-the-day" className="text-amber-400 underline">OIR test</Link> and PPDT) sends most
          candidates home, so practise early with the free{' '}
          <Link href="/wat-practice-today" className="text-amber-400 underline">WAT</Link> and{' '}
          <Link href="/srt-practice-today" className="text-amber-400 underline">SRT</Link> drills.
        </p>
      </section>

      {cds1 && (
        <SignUpCta
          title={`CDS 1 2027 capsule: ₹${cds1.priceInr}`}
          text="Timed CDS English, GK and Maths mock tests made from past CDS papers, plus the SSB Pack (PPDT, OIR, WAT, SRT, TAT and more) until the end of exam day. Going only for OTA? There is an OTA capsule with English and GK, at the same price. Sign up free to see what is inside."
        />
      )}

      <Faqs faqs={FAQS} />
    </SeoShell>
  );
}
