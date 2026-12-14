import { AdminRevenue } from '@/components/AdminRevenue';
import { AdminHeader } from '@/components/AdminUi';

export default function RevenuePage() {
  return (
    <div className="space-y-5">
      <AdminHeader title="Revenue" description="Paid vs free Pro, earnings till now, next autopay dates and which campaigns paid." />
      <AdminRevenue />
    </div>
  );
}
