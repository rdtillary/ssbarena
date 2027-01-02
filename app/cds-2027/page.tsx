import type { Metadata } from 'next';
import { Logo } from '@/components/Logo';
import { ExamCapsules } from '@/components/ExamCapsules';

// The link sent in the DM of the "CDS 2027" reel (comment CDS). Public: the four CDS capsules are
// visible before sign-up. Share it with UTM tags:
//   /cds-2027?utm_source=instagram&utm_medium=dm&utm_campaign=cds2027

export const metadata: Metadata = {
  title: 'CDS 1 and CDS 2 2027 Capsules | SSB Arena',
  description: 'CDS 2027 previous papers, chapter-wise sets and mini tests, for IMA and OTA, with the SSB Pack included free till your exam day.',
  alternates: { canonical: '/cds-2027' },
  openGraph: {
    title: 'CDS 2027 Capsules: written exam + SSB Pack',
    description: 'Previous papers, chapter-wise sets and mini tests for CDS 1 and CDS 2 2027.',
    images: ['/exams/cds-1-academy.png'],
  },
};

export default function Cds2027CapsulesPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 pt-6 pb-12 space-y-5">
      <div className="flex justify-center">
        <Logo compact />
      </div>
      <header className="text-center space-y-2">
        <h1 className="text-2xl font-black text-white leading-tight">CDS 2027 Capsules</h1>
        <p className="text-sm text-slate-300">Choose IMA or OTA for your attempt. The SSB Pack comes free with every capsule.</p>
      </header>
      <ExamCapsules exam="cds" />
    </main>
  );
}
