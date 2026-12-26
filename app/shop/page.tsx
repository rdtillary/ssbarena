import type { Metadata } from 'next';
import { Promises, TeeCard } from '@/components/shop/ui';
import { TEES, TEE_PRICE_INR, inr, teeImage } from '@/lib/shop';

export const metadata: Metadata = {
  title: 'S.A.S, the SSB Arena Store: defence T-shirts',
  description: `Black cotton T-shirts for defence aspirants, printed to order. ${inr(TEE_PRICE_INR)} each, delivered across India in 5 to 7 days.`,
  alternates: { canonical: '/shop' },
  openGraph: { title: 'S.A.S, the SSB Arena Store', description: `Black defence T-shirts, ${inr(TEE_PRICE_INR)} each.`, images: [{ url: teeImage(TEES[0].slug, 'folded'), width: 1200, height: 1200 }] },
};

export default function ShopPage() {
  return (
    <main>
      <section className="bg-[#111113] text-white">
        <div className="mx-auto grid max-w-6xl md:grid-cols-2 md:items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={teeImage('arjun-tank', 'close')} alt="Close-up of the Arjun tank print on a black T-shirt" width={1200} height={1200} className="aspect-[4/3] w-full object-cover md:order-last md:aspect-square" />
          <div className="px-4 pb-10 pt-7 md:py-12 md:pr-12">
            <h1 className="text-4xl font-black leading-[1.05] sm:text-5xl lg:text-6xl">Wear what you are working for.</h1>
            <p className="mt-4 max-w-sm text-base text-neutral-300">Four black cotton T-shirts, drawn line by line. {inr(TEE_PRICE_INR)} each.</p>
            <a href="#tees" className="mt-6 inline-flex h-12 items-center rounded-md bg-white px-7 text-base font-bold text-neutral-950 hover:bg-neutral-200">Shop T-shirts</a>
          </div>
        </div>
      </section>
      <section id="tees" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-10 sm:pt-14">
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl font-black">T-shirts</h2>
          <p className="text-sm text-neutral-600">{TEES.length} designs</p>
        </div>
        <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
          {TEES.map((t, i) => <li key={t.slug}><TeeCard tee={t} eager={i < 2} /></li>)}
        </ul>
      </section>
      <section aria-label="Why buy here" className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <div className="border-t border-neutral-200 pt-10"><Promises /></div>
      </section>
    </main>
  );
}
