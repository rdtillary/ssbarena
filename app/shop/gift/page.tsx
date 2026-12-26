import type { Metadata } from 'next';
import { GiftView } from '@/components/shop/GiftView';

export const metadata: Metadata = { title: 'Free T-shirt with the Lifetime Pass | SSB Arena Store', robots: { index: false } };

export default function GiftPage() {
  return <GiftView />;
}
