import type { Metadata } from 'next';
import { GiftView } from '@/components/shop/GiftView';

export const metadata: Metadata = { title: 'Your free T-shirt | SSB Arena Store', robots: { index: false } };

export default function GiftPage() {
  return <GiftView />;
}
