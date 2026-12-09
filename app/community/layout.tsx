import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Community | SSB Arena',
  description: 'See SSB Arena cadets, their points, streaks and badges.',
  robots: { index: false, follow: true },
};

export default function CommunityLayout({ children }: { children: React.ReactNode }) {
  return children;
}
