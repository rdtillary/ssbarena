import type { Metadata } from 'next';
import { AddressStep } from '@/components/shop/AddressStep';

export const metadata: Metadata = { title: 'Delivery address | SSB Arena Store', robots: { index: false } };

export default function AddressPage() {
  return <AddressStep />;
}
