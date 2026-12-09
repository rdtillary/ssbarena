import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// The signed-in user's invite code, link and referral numbers. Also used by the result scorecards.
export async function GET(req: Request) {
  const supabase = createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });

  const { data, error } = await supabase.rpc('my_referral_summary');
  if (error || !data?.code) {
    if (error) console.error('my_referral_summary failed', error.message);
    return NextResponse.json({ error: 'Invites are not available yet' }, { status: 503 });
  }
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || new URL(req.url).host;
  const proto = req.headers.get('x-forwarded-proto') || 'https';
  return NextResponse.json(
    { ...data, url: `${proto}://${host}/join/${data.code}` },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}
