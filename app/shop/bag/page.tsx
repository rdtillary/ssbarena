import type { Metadata } from 'next';
import { BagView } from '@/components/shop/BagView';

export const metadata: Metadata = { title: 'Your bag | SSB Arena Store', robots: { index: false } };

export default function BagPage() {
  return <BagView />;
}
