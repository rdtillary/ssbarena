'use client';

import { SHOP_LIVE } from '@/lib/shop';
import Link from 'next/link';
import { GovDisclaimer } from '@/components/GovDisclaimer';
import { useBrand } from '@/components/institute/BrandProvider';

export function Footer() {
  const { brand } = useBrand();
  if (brand) {
    return (
      <footer className="border-t border-slate-800/80 bg-slate-950 text-slate-400 text-xs py-8 px-4 mb-16 md:mb-0">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} {brand.name}</p>
          <div className="flex gap-4">
            <Link href="/terms" className="hover:text-amber-400">Terms</Link>
            <Link href="/privacy" className="hover:text-amber-400">Privacy</Link>
            <Link href="/contact" className="hover:text-amber-400">Contact</Link>
          </div>
        </div>
      </footer>
    );
  }
  return (
    <footer className="border-t border-slate-800/80 bg-slate-950 text-slate-400 text-xs py-8 px-4 mb-16 md:mb-0">
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <p>© {new Date().getFullYear()} SSB Arena. Independent SSB Practice Simulator.</p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link href="/free-ssb-practice" className="hover:text-amber-400">Free practice</Link>
          <Link href="/nda-exam-2027" className="hover:text-amber-400">NDA 2027</Link>
          <Link href="/cds-exam-2027" className="hover:text-amber-400">CDS 2027</Link>
          <Link href="/ssb-centres" className="hover:text-amber-400">SSB centres</Link>
          {SHOP_LIVE && <Link href="/shop" className="hover:text-amber-400">Shop</Link>}
          <Link href="/pricing" className="hover:text-amber-400">Pricing</Link>
          <Link href="/terms" className="hover:text-amber-400">Terms</Link>
          <Link href="/privacy" className="hover:text-amber-400">Privacy</Link>
          <Link href="/refund-policy" className="hover:text-amber-400">Refund Policy</Link>
          <Link href="/collaborate" className="hover:text-amber-400">Collaborate</Link>
          <Link href="/contact" className="hover:text-amber-400">Contact</Link>
        </div>
      </div>
      <GovDisclaimer className="max-w-5xl mx-auto mt-6 pt-6 border-t border-slate-800/80 text-[11px]" />
    </footer>
  );
}
