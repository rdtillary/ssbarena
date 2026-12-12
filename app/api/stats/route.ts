import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const { count } = await createAdminSupabase()
    .from('profiles')
    .select('id', { count: 'exact', head: true });
  return NextResponse.json(
    { users: count || 0 },
    { headers: { 'Cache-Control': 's-maxage=300' } }
  );
}
