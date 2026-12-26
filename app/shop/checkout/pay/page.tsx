import type { Metadata } from 'next';
import { PayStep } from '@/components/shop/PayStep';

export const metadata: Metadata = { title: 'Review and pay | SSB Arena Store', robots: { index: false } };

export default function PayPage() {
  return <PayStep />;
}
