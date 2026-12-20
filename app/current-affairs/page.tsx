import type { Metadata } from 'next';
import { CurrentAffairsApp } from '@/components/ca/CurrentAffairsApp';

export const metadata: Metadata = {
  title: 'Defence Current Affairs Today — 15 Swipe Cards + Quiz | SSB Arena',
  description:
    'Daily defence and national current affairs for NDA, CDS, AFCAT and SSB: 15 swipe cards every morning at 6 AM, each with a one-line SSB angle, plus a 10-question quiz.',
  alternates: { canonical: '/current-affairs' },
  openGraph: {
    title: 'Defence current affairs today — swipe cards for SSB',
    description: '15 new cards every morning with an SSB angle on each, plus a daily quiz.',
    url: '/current-affairs',
    type: 'website',
  },
};

export default function CurrentAffairsPage() {
  return <CurrentAffairsApp />;
}
