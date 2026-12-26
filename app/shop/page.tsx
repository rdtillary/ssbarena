import type { Metadata } from 'next';
import Link from 'next/link';
import { TEES, TEE_PRICE_INR, VIEW_ALT, inr, teeImage } from '@/lib/shop';

export const metadata: Metadata = {
  title: 'Shop: defence T-shirts | SSB Arena',
  description: `Black cotton T-shirts for defence aspirants, printed to order. ${inr(TEE_PRICE_INR)} each, delivered across India.`,
  alternates: { canonical: '/shop' },
  openGraph: { title: 'SSB Arena shop', description: `Black defence T-shirts, ${inr(TEE_PRICE_INR)} each.`, images: [{ url: teeImage(TEES[0].slug, 'folded'), width: 1200, height: 1200 }] },
};

export default function ShopPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:pt-12">
      <h1 className="text-2xl font-black text-white sm:text-3xl">T-shirts</h1>
      <p className="mt-1 text-sm text-slate-400">Black cotton, printed to order. {inr(TEE_PRICE_INR)} each.</p>
      <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-12">
        {TEES.map((t, i) => (
          <li key={t.slug}>
            <Link href={`/shop/${t.slug}`} className="group block">
              <div className="relative aspect-square overflow-hidden rounded-lg bg-slate-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={teeImage(t.slug, 'front', true)} srcSet={`${teeImage(t.slug, 'front', true)} 600w, ${teeImage(t.slug, 'front')} 1200w`} sizes="(min-width: 1024px) 490px, 48vw" alt={`${t.name}, ${VIEW_ALT.front}`} width={600} height={600} loading={i < 2 ? 'eager' : 'lazy'} className="h-full w-full object-cover" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={teeImage(t.slug, 'close', true)} alt="" aria-hidden width={600} height={600} loading="lazy" className="absolute inset-0 hidden h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100 sm:block" />
              </div>
              <div className="mt-3 sm:flex sm:items-baseline sm:justify-between sm:gap-3">
                <h2 className="text-sm font-bold text-white group-hover:text-amber-400 sm:text-base">{t.name}</h2>
                <p className="text-sm font-semibold text-slate-300 sm:order-last">{inr(TEE_PRICE_INR)}</p>
              </div>
              <p className="mt-0.5 text-xs text-slate-400 sm:text-sm">{t.line}</p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
