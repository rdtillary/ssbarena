import type { Metadata } from 'next';
import { OrdersView } from '@/components/shop/OrdersView';

export const metadata: Metadata = { title: 'Your T-shirt orders | SSB Arena', robots: { index: false } };

export default function OrdersPage() {
  return <OrdersView />;
}
