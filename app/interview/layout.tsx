import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'AI SSB Interview: Mock IO Interview from your PIQ',
  description:
    'Fill your PIQ and face an AI interviewing officer: comprehensive question, PIQ cross-questions, typed or spoken answers, and an OLQ-based assessment.',
  alternates: { canonical: '/interview' },
};

export default function InterviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
