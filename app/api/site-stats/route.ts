import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

// Real counts from Supabase for the home page. Recomputed at most once an hour.
export const revalidate = 3600;

/** A count below this is sent as null, so the home page hides it. */
const MIN_TO_SHOW = 50;

const shown = (n: number | null) => (n !== null && n >= MIN_TO_SHOW ? n : null);

export async function GET() {
  try {
    const admin = createAdminSupabase();
    const [all, pro] = await Promise.all([
      admin.from('profiles').select('id', { count: 'exact', head: true }),
      admin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('is_pro', true)
        .or(`pro_expires_at.is.null,pro_expires_at.gt.${new Date().toISOString()}`),
    ]);
    return NextResponse.json({
      students: all.error ? null : shown(all.count),
      pro: pro.error ? null : shown(pro.count),
    });
  } catch {
    return NextResponse.json({ students: null, pro: null });
  }
}
