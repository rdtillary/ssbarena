import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';

const NEED_SQL = 'Run supabase/migrations/20261214_manual_pro_marks.sql in the Supabase SQL editor first.';

/** Marks a Pro user as paid to the admin directly (UPI/cash, with amount) or as free. */
export async function POST(req: Request) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const admin = createAdminSupabase();

  let userId = String(body.user_id || '');
  if (!userId && body.email) {
    const { data } = await admin.from('profiles').select('id').eq('email', String(body.email).trim().toLowerCase()).maybeSingle();
    userId = data?.id || '';
  }
  if (!userId) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  if (body.clear) {
    const { error } = await admin.from('manual_pro_marks').delete().eq('user_id', userId);
    if (error) return NextResponse.json({ error: NEED_SQL }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  const paid = Boolean(body.paid);
  const amount = paid ? Number(body.amount_inr) : 0;
  if (paid && (!Number.isFinite(amount) || amount < 0 || amount > 100000)) {
    return NextResponse.json({ error: 'Enter the amount they paid you (₹).' }, { status: 400 });
  }
  const paidOn = /^\d{4}-\d{2}-\d{2}$/.test(String(body.paid_on || '')) ? body.paid_on : null;
  const { error } = await admin.from('manual_pro_marks').upsert({
    user_id: userId,
    paid,
    amount_inr: Math.round(amount * 100) / 100,
    paid_on: paidOn,
    note: body.note ? String(body.note).slice(0, 200) : null,
    updated_at: new Date().toISOString(),
  });
  if (error) return NextResponse.json({ error: NEED_SQL }, { status: 400 });
  return NextResponse.json({ ok: true });
}
