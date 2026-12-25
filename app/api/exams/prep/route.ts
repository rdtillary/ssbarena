import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { currentUser } from '@/lib/exam-server';
import { getSeries } from '@/lib/exams';
import { syncPrep } from '@/lib/prep-server';

export const dynamic = 'force-dynamic';

// The signed-in student's preparation bar for one capsule.
export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Please sign in first' }, { status: 401 });
  const series = new URL(req.url).searchParams.get('series') || '';
  if (!getSeries(series)) return NextResponse.json({ error: 'Capsule not found.' }, { status: 404 });
  try {
    return NextResponse.json((await syncPrep(createAdminSupabase(), user.id, series)).prep);
  } catch (e: any) {
    console.error('Preparation bar failed', e?.message);
    return NextResponse.json({ error: 'Could not load your preparation.' }, { status: 500 });
  }
}
