import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { capsuleStats } from '@/lib/capsule-stats';
import { getSeries } from '@/lib/exams';

export const dynamic = 'force-dynamic';

// Counts only: questions per chapter in the chapter bank, and the average per previous year paper.
export async function GET(req: Request) {
  const series = new URL(req.url).searchParams.get('series') || '';
  if (!getSeries(series)) return NextResponse.json({ error: 'Capsule not found.' }, { status: 404 });
  try {
    return NextResponse.json(await capsuleStats(createAdminSupabase(), series));
  } catch (e: any) {
    console.error('Chapter stats failed', e?.message);
    return NextResponse.json({ error: 'Could not load the analysis.' }, { status: 500 });
  }
}
