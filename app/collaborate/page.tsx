import type { Metadata } from 'next';
import { CollabForm } from '@/components/CollabForm';
import { COLLAB_PATH } from '@/lib/collab';

export const metadata: Metadata = {
  title: 'Collaborate with SSB Arena',
  description: 'Brands, coaching institutes and creators: tell us about your idea and we will get back to you.',
  alternates: { canonical: COLLAB_PATH },
};

export default function CollaboratePage() {
  return (
    <main className="mx-auto max-w-lg space-y-5 px-4 py-10">
      <div className="space-y-2">
        <h1 className="text-2xl font-black text-white">Collaborate with SSB Arena</h1>
        <p className="text-sm text-slate-300">
          We help defence aspirants prepare for SSB, NDA and CDS, here and on Instagram at{' '}
          <a href="https://www.instagram.com/ssb.arena/" target="_blank" rel="noopener noreferrer" className="font-bold text-amber-400">@ssb.arena</a>.
          Tell us about your idea and we will contact you.
        </p>
      </div>
      <CollabForm />
    </main>
  );
}
