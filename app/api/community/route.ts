import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { earnedBadges, pointsFor, type MemberStats } from '@/lib/gamification';

// Public community list: masked names, avatars, points and badges only.
// Users who chose "Hide me" are left out by the SQL function. Recomputed at most every 2 minutes.
export const revalidate = 120;

export async function GET() {
  try {
    const admin = createAdminSupabase();
    const { data, error } = await admin.rpc('community_rows', { p_uid: null });
    if (error) return NextResponse.json({ members: [], ready: false });
    const members = ((data || []) as MemberStats[])
      .map((s) => ({ ...s, points: pointsFor(s), badges: earnedBadges(s).map((b) => b.id) }))
      .sort((a, b) => b.points - a.points || Date.parse(a.joined_at) - Date.parse(b.joined_at));
    return NextResponse.json({ members, ready: true });
  } catch {
    return NextResponse.json({ members: [], ready: false });
  }
}
