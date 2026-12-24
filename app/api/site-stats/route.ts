import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

// Live student count from Supabase for the home page, read on every request.
// (A `revalidate` here made Next bake the count into the build, so it
// jumped back to the build-time number after every deploy.)
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

const NO_STORE = { 'Cache-Control': 'no-store, max-age=0' };

/** A count below this is sent as null, so the home page hides it. */
const MIN_TO_SHOW = 50;

const shown = (n: number | null) => (n !== null && n >= MIN_TO_SHOW ? n : null);

export async function GET() {
  try {
    const admin = createAdminSupabase();
    const all = await admin.from('profiles').select('id', { count: 'exact', head: true });
    return NextResponse.json({ students: all.error ? null : shown(all.count) }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ students: null }, { headers: NO_STORE });
  }
}
