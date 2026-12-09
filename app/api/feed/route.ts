import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

// Real recent activity for the home page ticker (masked names only). Refreshed every 20 seconds.
export const revalidate = 20;

export async function GET() {
  try {
    const admin = createAdminSupabase();
    const { data, error } = await admin.rpc('community_feed', { p_limit: 40 });
    return NextResponse.json({ events: error ? [] : data || [] });
  } catch {
    return NextResponse.json({ events: [] });
  }
}
