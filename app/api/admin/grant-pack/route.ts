import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/admin-auth';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { getPack } from '@/lib/packs';

export const runtime = 'nodejs';

// Admin only: unlocks a mini pack for a user by email (paid you directly, or free).
export async function POST(req: Request) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });

  const { email, packId, paid, amount_inr } = await req.json().catch(() => ({}));
  const pack = getPack(String(packId || ''));
  if (!pack) return NextResponse.json({ error: 'Pick a pack.' }, { status: 400 });
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return NextResponse.json({ error: 'Enter the user email.' }, { status: 400 });

  const admin = createAdminSupabase();
  const { data: profile } = await admin.from('profiles').select('id').eq('email', cleanEmail).maybeSingle();
  if (!profile) {
    return NextResponse.json({ error: 'User email not found. Ask them to sign in once first.' }, { status: 404 });
  }
  const rupees = paid ? Math.max(0, Math.round(Number(amount_inr) || 0)) : 0;
  const { error } = await admin.from('pack_purchases').upsert(
    { user_id: profile.id, pack_id: pack.id, razorpay_order_id: null, amount_paise: rupees * 100 },
    { onConflict: 'user_id,pack_id' }
  );
  if (error) {
    console.error('Admin pack grant failed', error.message);
    return NextResponse.json({ error: 'Could not unlock the pack.' }, { status: 500 });
  }
  return NextResponse.json({
    message: `${pack.title} unlocked for ${cleanEmail} (${paid ? `paid you ₹${rupees}` : 'free'})`,
  });
}
