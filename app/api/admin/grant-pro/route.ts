import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

export async function POST(req: Request) {
  const supabase = createServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (data?.user?.email?.toLowerCase() !== process.env.ADMIN_EMAIL?.toLowerCase()) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const { email, duration = 'lifetime', until } = await req.json();
  if (!['month', 'year', 'lifetime', 'custom'].includes(duration)) {
    return NextResponse.json({ error: 'Invalid duration' }, { status: 400 });
  }
  const admin = createAdminSupabase();
  const cleanEmail = String(email || '').trim().toLowerCase();

  // Month / year extend from the current expiry if Pro is still running; lifetime = no expiry.
  let expiresAt: string | null = null;
  if (duration === 'custom') {
    // Exact end date picked by the admin: Pro runs through the end of that day (IST).
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(until || ''))) {
      return NextResponse.json({ error: 'Pick a valid end date.' }, { status: 400 });
    }
    const end = new Date(`${until}T23:59:59+05:30`);
    if (Number.isNaN(end.getTime()) || end.getTime() <= Date.now()) {
      return NextResponse.json({ error: 'The end date must be in the future.' }, { status: 400 });
    }
    expiresAt = end.toISOString();
  } else if (duration !== 'lifetime') {
    const { data: cur } = await admin
      .from('profiles')
      .select('is_pro, pro_expires_at')
      .eq('email', cleanEmail)
      .maybeSingle();
    const curEnd = cur?.pro_expires_at ? new Date(cur.pro_expires_at) : null;
    const base = curEnd && curEnd.getTime() > Date.now() ? curEnd : new Date();
    const end = new Date(base);
    if (duration === 'month') end.setMonth(end.getMonth() + 1);
    else end.setFullYear(end.getFullYear() + 1);
    expiresAt = end.toISOString();
  }

  const { data: updated, error } = await admin
    .from('profiles')
    .update({ is_pro: true, pro_expires_at: expiresAt })
    .eq('email', cleanEmail)
    .select();

  if (error || !updated || updated.length === 0) {
    return NextResponse.json(
      { error: 'User email not found. Ask them to sign in once first.' },
      { status: 404 }
    );
  }

  const label =
    duration === 'lifetime'
      ? 'lifetime (no expiry)'
      : `${duration === 'custom' ? 'custom date' : `1 ${duration}`} (until ${new Date(expiresAt!).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })})`;
  return NextResponse.json({ message: `Pro activated for ${label}: ${cleanEmail}` });
}
