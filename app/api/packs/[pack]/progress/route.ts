import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { currentUser, isAdminUser } from '@/lib/exam-server';
import { ownsPack } from '@/lib/pack-server';
import { getPack } from '@/lib/packs';

// Marks one day complete.
export async function POST(req: Request, { params }: { params: { pack: string } }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ success: true, saved: false }); // free day tried without an account

  const pack = getPack(params.pack);
  const { day } = await req.json().catch(() => ({}));
  const n = Number(day);
  if (!pack || !Number.isInteger(n) || n < 1 || n > pack.days) {
    return NextResponse.json({ error: 'Day not found.' }, { status: 404 });
  }

  try {
    const admin = createAdminSupabase();
    if (!pack.freeDays.includes(n) && !isAdminUser(user.email) && !(await ownsPack(admin, user.id, pack.id))) {
      return NextResponse.json({ error: 'Buy this pack first.' }, { status: 402 });
    }
    const { error } = await admin
      .from('pack_progress')
      .upsert({ user_id: user.id, pack_id: pack.id, day: n }, { onConflict: 'user_id,pack_id,day', ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error('Saving pack progress failed', e?.message);
    return NextResponse.json({ error: 'Could not save your progress.' }, { status: 500 });
  }
}
