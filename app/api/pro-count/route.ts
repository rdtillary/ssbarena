import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

// Real count of aspirants with Pro right now. Recomputed at most once an hour.
export const revalidate = 3600;

/** Below this many Pro users the home page shows no counter at all. */
const PRO_COUNT_MIN_TO_SHOW = 50;

export async function GET() {
  try {
    const admin = createAdminSupabase();
    const { count, error } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('is_pro', true)
      .or(`pro_expires_at.is.null,pro_expires_at.gt.${new Date().toISOString()}`);
    if (error) throw error;
    const n = count ?? 0;
    return NextResponse.json({ count: n >= PRO_COUNT_MIN_TO_SHOW ? n : null });
  } catch {
    return NextResponse.json({ count: null });
  }
}
