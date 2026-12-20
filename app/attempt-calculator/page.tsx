import type { Metadata } from 'next';
import { SeoShell } from '@/components/seo/SeoShell';
import { AttemptCalculator } from '@/components/AttemptCalculator';

const PATH = '/attempt-calculator';

export const metadata: Metadata = {
  title: 'Free SSB Attempt Calculator: NDA, CDS, AFCAT and Army Entries | SSB Arena',
  description:
    'Enter your date of birth and qualification and see every officer entry you can apply for (NDA, CDS, AFCAT, TES, TGC, SSC Tech, NCC) and how many chances you have left. Free, no login.',
  alternates: { canonical: PATH },
  openGraph: {
    title: 'Free SSB attempt calculator',
    description: 'Which officer entries can you apply for, and how many chances are left? Check in 30 seconds.',
    url: PATH,
    type: 'website',
  },
};

export default function Page() {
  return (
    <SeoShell path={PATH} crumb="Attempt calculator">
      <AttemptCalculator />
    </SeoShell>
  );
}
