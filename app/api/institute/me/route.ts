import { NextResponse } from 'next/server';
import { createServerSupabase, getFullUser } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { batchStatus } from '@/lib/institute';
import { branding, syncBatch } from '@/lib/institute-server';
import { isIdLogin, isPhoneLogin } from '@/lib/login-id';

export const dynamic = 'force-dynamic';

// Which institute (if any) the signed-in user belongs to, plus its study material.
export async function GET() {
  const supabase = createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const user: any = auth?.user;
  if (!user) return NextResponse.json({ institute: null });
  const admin = createAdminSupabase();

  const fields = 'id, batch_id, institute_id, granted_until, batches(batch_name, is_live, start_date, end_date), institutes(*)';
  let { data: seat } = await admin.from('institute_enrollments').select(fields).eq('user_id', user.id).maybeSingle();

  // Pre-approved list: link a seat that lists this user's own email or mobile number.
  // email_confirmed_at is not in the sign-in token: ask the auth server only in this case.
  const confirmed = async () => Boolean((await getFullUser(supabase)).data?.user?.email_confirmed_at);
  if (!seat && user.email && !isIdLogin(user.email) && (await confirmed())) {
    const phone = isPhoneLogin(user.email);
    const value = phone ? user.email.split('@')[0] : user.email.toLowerCase();
    const { data: open } = await admin
      .from('institute_enrollments')
      .select('id')
      .eq(phone ? 'student_phone' : 'student_email', value)
      .is('user_id', null)
      .limit(1);
    if (open?.length) {
      await admin.from('institute_enrollments').update({ user_id: user.id }).eq('id', open[0].id).is('user_id', null);
      seat = (await admin.from('institute_enrollments').select(fields).eq('user_id', user.id).maybeSingle()).data;
    }
  }

  const s = seat as any;
  if (!s) {
    // Seat gone but still linked: keep the academy's branding, with access ended.
    const { data: p } = await admin.from('profiles').select('institute_id, institutes(*)').eq('id', user.id).maybeSingle();
    const i = (p as any)?.institutes;
    return NextResponse.json({ institute: i ? branding(i) : null, active: false, materials: [] });
  }

  const active = Boolean(s.institutes.is_active && batchStatus(s.batches) === 'active');
  // Starts upcoming batches and closes finished ones, only when the saved access is out of date.
  const granted = s.granted_until ? Date.parse(s.granted_until) : 0;
  const expected = Date.parse(`${s.batches.end_date}T00:00:00+05:30`) + 86400000;
  if (active ? granted !== expected : granted > Date.now()) await syncBatch(admin, s.batch_id);
  const materials: { id: string; title: string; description: string | null; url: string | null; date: string }[] = [];
  if (active) {
    const { data: rows } = await admin
      .from('institute_materials')
      .select('id, title, description, file_url, created_at')
      .eq('institute_id', s.institute_id)
      .order('created_at', { ascending: false });
    for (const m of rows || []) {
      let url = m.file_url;
      if (url && !url.startsWith('https://')) {
        url = (await admin.storage.from('institute-materials').createSignedUrl(url, 3600)).data?.signedUrl || null;
      }
      materials.push({ id: m.id, title: m.title, description: m.description, url, date: m.created_at });
    }
  }
  return NextResponse.json({
    institute: branding(s.institutes),
    active,
    batchName: s.batches.batch_name,
    endDate: s.batches.end_date,
    materials,
  });
}
