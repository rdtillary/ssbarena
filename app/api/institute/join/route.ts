import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { batchStatus, parseStudents } from '@/lib/institute';
import { createSeatAccount, syncBatch } from '@/lib/institute-server';

export const runtime = 'nodejs';

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

// Invite link: a student takes a free seat and receives an ID and password.
export async function POST(req: Request) {
  const { code, name, contact } = await req.json().catch(() => ({}));
  const student = parseStudents(`${String(name || '').replace(/[,;\t\n]/g, ' ')},${String(contact || '').replace(/[,;\t\n]/g, ' ')}`)[0];
  if (!String(name || '').trim() || !student) return bad('Enter your name.');

  const admin = createAdminSupabase();
  const { data: batch } = await admin
    .from('batches')
    .select('id, is_live, start_date, end_date, institutes(is_active)')
    .eq('invite_code', String(code || ''))
    .maybeSingle();
  if (!batch || !(batch as any).institutes?.is_active) return bad('This invite link is not valid.', 404);
  const status = batchStatus(batch);
  if (status === 'expired' || status === 'unpaid') return bad('This batch is not open for joining.', 409);

  const { data: seat, error } = await admin.rpc('reserve_seat', {
    p_batch: batch.id, p_name: student.name, p_email: student.email, p_phone: student.phone,
  });
  if (error) {
    return /BATCH_FULL/.test(error.message)
      ? bad('All seats in this batch are taken. Contact your coaching.', 409)
      : bad('Could not join. Please try again.', 500);
  }
  try {
    const credentials = await createSeatAccount(admin, seat);
    if (!credentials) throw new Error('account not created');
    await syncBatch(admin, batch.id);
    return NextResponse.json({ credentials });
  } catch (err: any) {
    console.error('join failed', err?.message);
    await admin.from('institute_enrollments').delete().eq('id', (seat as any).id).is('user_id', null);
    return bad('Could not join. Please try again.', 500);
  }
}
