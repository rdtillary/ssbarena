import type { Metadata } from 'next';
import { OrderView } from '@/components/shop/OrderView';

// The private key in the link must not leak to other sites or search engines.
export const metadata: Metadata = { title: 'Your order | SSB Arena', robots: { index: false }, referrer: 'same-origin' };

export default function OrderPage({ params }: { params: { no: string } }) {
  return <OrderView orderNo={params.no} />;
}
