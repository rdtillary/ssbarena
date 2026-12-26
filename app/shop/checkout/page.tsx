import type { Metadata } from 'next';
import { Checkout } from '@/components/shop/Checkout';

export const metadata: Metadata = { title: 'Your bag | SSB Arena', robots: { index: false } };

export default function CheckoutPage() {
  return <Checkout />;
}
