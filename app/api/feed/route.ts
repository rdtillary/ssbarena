import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

// Real recent activity for the home page ticker (masked names only). Refreshed every 2 minutes (each refresh is a database read).
export const revalidate = 120;

export async function GET() {
  try {
    const admin = createAdminSupabase();
    const { data, error } = await admin.rpc('community_feed', { p_limit: 40 });
    return NextResponse.json({ events: error ? [] : data || [] });
  } catch {
    return NextResponse.json({ events: [] });
  }
}
