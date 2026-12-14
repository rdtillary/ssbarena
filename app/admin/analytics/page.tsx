import { AdminUserData } from '@/components/AdminUserData';
import { ActiveAutopayTile } from '@/components/AdminRevenue';

export default function AnalyticsPage() {
  return (
    <div className="space-y-4">
      <ActiveAutopayTile />
      <AdminUserData view="analytics" />
    </div>
  );
}
