import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

/** Signed-in user + Pro status for the interview API routes. */
export async function interviewUser() {
  const { data: auth } = await createServerSupabase().auth.getUser();
  const user = auth?.user || null;
  const admin = createAdminSupabase();
  if (!user) return { user: null, admin, isPro: false };
  const { data: p } = await admin.from('profiles').select('is_pro, pro_expires_at').eq('id', user.id).single();
  const isPro = Boolean(p?.is_pro && (!p?.pro_expires_at || new Date(p.pro_expires_at) > new Date()));
  return { user, admin, isPro };
}
