import type { Metadata } from 'next';
import Link from 'next/link';
import { SeoShell, InfoTable, Faqs, faqJsonLd } from '@/components/seo/SeoShell';
import { FACTS_CHECKED_ON } from '@/lib/seo';

const PATH = '/ssb-centres';

export const metadata: Metadata = {
  title: 'List of SSB Centres in India 2027 — Army, Navy and Air Force Selection Boards | SSB Arena',
  description:
    'All SSB interview centres in India: Army selection centres at Prayagraj, Bhopal, Bengaluru and Kapurthala, Naval selection boards, and the five Air Force Selection Boards, with board numbers.',
  alternates: { canonical: PATH },
  openGraph: {
    title: 'List of SSB centres in India',
    description: 'Army, Navy and Air Force SSB interview centres with their boards and cities.',
    url: PATH,
    type: 'article',
  },
};

const FAQS = [
  {
    q: 'How many SSB centres are there in India?',
    a: 'There are four Army selection centres (with several boards each), five Air Force Selection Boards, and Naval selection boards at Bengaluru, Bhopal, Coimbatore, Visakhapatnam and Kolkata.',
  },
  {
    q: 'Can I choose my SSB centre?',
    a: 'No. The centre is allotted by the service that calls you for the interview, and your call-up letter names it.',
  },
  {
    q: 'Is the SSB process the same at every centre?',
    a: 'Yes. All boards follow the same five-day procedure: screening (OIR and PPDT) on Day 1, psychology tests (TAT, WAT, SRT, SD) on Day 2, GTO tasks on Days 3 and 4 with the personal interview, and the conference on Day 5. Air Force candidates for flying branch also take the CPSS.',
  },
];

export default function SsbCentresPage() {
  return (
    <SeoShell path={PATH} crumb="SSB centres" jsonLd={[faqJsonLd(FAQS)]}>
      <section className="space-y-3">
        <h1 className="text-3xl font-black text-white">List of SSB centres in India</h1>
        <p className="text-slate-300">
          Every NDA, CDS, AFCAT, TES, TGC, SSC and NCC special entry candidate goes through a five-day Services
          Selection Board (SSB) interview at one of these centres.
        </p>
        <p className="text-xs text-slate-500">Last checked {FACTS_CHECKED_ON}.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">Army selection centres</h2>
        <InfoTable
          head={['Centre', 'City', 'Boards']}
          rows={[
            ['Selection Centre East (SCE)', 'Prayagraj, Uttar Pradesh', '11, 14, 18, 19 and 34 SSB'],
            ['Selection Centre Central (SCC)', 'Bhopal, Madhya Pradesh', '20, 21 and 22 SSB'],
            ['Selection Centre South (SCS)', 'Bengaluru, Karnataka', '17 and 24 SSB'],
            ['Selection Centre North (SCN)', 'Kapurthala, Punjab', '31 and 32 SSB'],
          ]}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">Navy selection boards</h2>
        <InfoTable
          head={['Board', 'City']}
          rows={[
            ['12 SSB (at Selection Centre South)', 'Bengaluru, Karnataka'],
            ['33 SSB (at Selection Centre Central)', 'Bhopal, Madhya Pradesh'],
            ['Naval Selection Board (NSB) Coimbatore', 'Coimbatore, Tamil Nadu'],
            ['Naval Selection Board (NSB) Visakhapatnam', 'Visakhapatnam, Andhra Pradesh'],
            ['Naval Selection Board (NSB) Kolkata', 'Kolkata, West Bengal'],
          ]}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">Air Force Selection Boards (AFSB)</h2>
        <InfoTable
          head={['Board', 'City']}
          rows={[
            ['1 AFSB', 'Dehradun, Uttarakhand'],
            ['2 AFSB', 'Mysuru, Karnataka'],
            ['3 AFSB', 'Gandhinagar, Gujarat'],
            ['4 AFSB', 'Varanasi, Uttar Pradesh'],
            ['5 AFSB', 'Guwahati, Assam'],
          ]}
        />
      </section>

      <section className="space-y-3 text-sm text-slate-300">
        <h2 className="text-xl font-bold text-white">What happens at the SSB</h2>
        <ol className="list-decimal pl-5 space-y-1">
          <li>
            <strong className="text-white">Day 1, screening:</strong>{' '}
            <Link href="/oir-question-of-the-day" className="text-amber-400 underline">OIR test</Link> and PPDT
            (picture perception and group discussion). Many candidates are sent home the same day.
          </li>
          <li>
            <strong className="text-white">Day 2, psychology:</strong> TAT,{' '}
            <Link href="/wat-practice-today" className="text-amber-400 underline">WAT</Link>,{' '}
            <Link href="/srt-practice-today" className="text-amber-400 underline">SRT</Link> and self description.
          </li>
          <li>
            <strong className="text-white">Days 3 and 4, GTO and interview:</strong> group discussions, planning
            exercise, obstacles, group tasks, lecturette and the personal interview.
          </li>
          <li>
            <strong className="text-white">Day 5, conference:</strong> results are announced.
          </li>
        </ol>
      </section>

      <Faqs faqs={FAQS} />
    </SeoShell>
  );
}
