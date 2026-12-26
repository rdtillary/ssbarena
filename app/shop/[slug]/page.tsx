import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductView } from '@/components/shop/ProductView';
import { TEES, TEE_PRICE_INR, getTee, inr, teeImage } from '@/lib/shop';

export const dynamicParams = false;
export const generateStaticParams = () => TEES.map((t) => ({ slug: t.slug }));

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const t = getTee(params.slug);
  if (!t) return {};
  return {
    title: `${t.name} T-shirt, ${inr(TEE_PRICE_INR)} | SSB Arena`,
    description: `${t.line}. ${t.story}`,
    alternates: { canonical: `/shop/${t.slug}` },
    openGraph: { title: `${t.name} T-shirt`, description: t.line, images: [{ url: teeImage(t.slug, 'front'), width: 1200, height: 1200 }] },
  };
}

export default function TeePage({ params }: { params: { slug: string } }) {
  const tee = getTee(params.slug);
  if (!tee) notFound();
  return <ProductView tee={tee} />;
}
