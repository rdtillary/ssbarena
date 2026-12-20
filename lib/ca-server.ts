// Server only: who may open which Current Affairs set.
import { createAdminSupabase } from '@/lib/supabase/admin';
import { currentUser, isAdminUser } from '@/lib/exam-server';
import { CA_PUBLISH_HOUR_IST, istDay, istTime } from '@/lib/current-affairs';
import { generateCaDay } from '@/lib/ca-generate';

export async function caViewer() {
  const user = await currentUser();
  const admin = createAdminSupabase();
  let isPro = false;
  if (user) {
    if (isAdminUser(user.email)) isPro = true;
    else {
      const { data } = await admin.from('profiles').select('is_pro, pro_expires_at').eq('id', user.id).maybeSingle();
      isPro = Boolean(data?.is_pro && (!data.pro_expires_at || new Date(data.pro_expires_at) > new Date()));
    }
  }
  return { user, admin, isPro, isAdmin: Boolean(user && isAdminUser(user.email)) };
}

let kicking = false;
/**
 * Safety net for the 5 AM job: if today's set is missing after it should exist,
 * start making it in the background (the page shows yesterday's set meanwhile).
 */
export function kickTodayIfMissing(admin: any, latestDay: string | null) {
  const today = istDay();
  if (latestDay === today || kicking) return;
  if (Date.now() < istTime(today, CA_PUBLISH_HOUR_IST).getTime() - 50 * 60_000) return; // before 5:10 AM IST
  kicking = true;
  generateCaDay(admin, today)
    .catch((e) => console.error('CA background generate failed', e))
    .finally(() => {
      kicking = false;
    });
}
