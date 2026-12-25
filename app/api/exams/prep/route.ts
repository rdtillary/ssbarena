import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { currentUser } from '@/lib/exam-server';
import { getSeries } from '@/lib/exams';
import { capsuleStats } from '@/lib/capsule-stats';
import { examOf } from '@/lib/chapters';
import { prepView } from '@/lib/prep';
import { syncPrep } from '@/lib/prep-server';

export const dynamic = 'force-dynamic';

// The student's preparation bar for one capsule.
export async function GET(req: Request) {
  const user = await currentUser();
  const series = new URL(req.url).searchParams.get('series') || '';
  if (!getSeries(series)) return NextResponse.json({ error: 'Capsule not found.' }, { status: 404 });
  try {
    // Signed-out visitors can look at the capsule, so they see the meter at zero.
    if (!user) {
      const stats = await capsuleStats(createAdminSupabase(), series);
      return NextResponse.json({ ...prepView(examOf(series), {}, {}, stats), signedOut: true });
    }
    return NextResponse.json((await syncPrep(createAdminSupabase(), user.id, series)).prep);
  } catch (e: any) {
    console.error('Preparation bar failed', e?.message);
    return NextResponse.json({ error: 'Could not load your preparation.' }, { status: 500 });
  }
}
