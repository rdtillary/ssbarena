import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { instituteByToken, issueCredentials } from '@/lib/institute-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const invalid = () => NextResponse.json({ error: 'Invalid link' }, { status: 403 });

// The coaching's manage page: its unique links and how each batch stands.
export async function GET(req: Request) {
  const admin = createAdminSupabase();
  const institute = await instituteByToken(admin, req.headers.get('x-manage-token'));
  if (!institute) return invalid();
  const { data: batches } = await admin
    .from('batches')
    .select('id, batch_name, start_date, end_date, duration_days, student_limit, price_per_student, invite_code, is_live, autopay_status, institute_enrollments(user_id)')
    .eq('institute_id', institute.id)
    .order('created_at');
  return NextResponse.json({
    name: institute.name,
    slug: institute.slug,
    batches: (batches || []).map(({ institute_enrollments, ...b }: any) => ({
      ...b,
      seats: institute_enrollments.length,
      pendingIds: institute_enrollments.filter((e: any) => !e.user_id).length,
    })),
  });
}

// Creates the next set of student IDs and passwords. Each password is shown exactly once.
export async function POST(req: Request) {
  const { token, batchId } = await req.json().catch(() => ({}));
  const admin = createAdminSupabase();
  const institute = await instituteByToken(admin, token);
  if (!institute) return invalid();
  const { data: batch } = await admin.from('batches').select('id, is_live').eq('id', batchId).eq('institute_id', institute.id).maybeSingle();
  if (!batch) return invalid();
  if (!batch.is_live) return NextResponse.json({ error: 'Payment is not confirmed yet.' }, { status: 402 });
  try {
    return NextResponse.json(await issueCredentials(admin, batch.id));
  } catch (err: any) {
    console.error('issuing credentials failed', err?.message);
    return NextResponse.json({ error: 'Could not create the IDs. Please try again.' }, { status: 500 });
  }
}
