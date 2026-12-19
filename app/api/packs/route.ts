import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { currentUser, isAdminUser } from '@/lib/exam-server';
import { claimFromCookie, hasPendingPack, ownsPack } from '@/lib/pack-server';
import { PACKS } from '@/lib/packs';

export const dynamic = 'force-dynamic';

// All packs, with whether this user owns each one and which days they finished.
export async function GET() {
  try {
    const user = await currentUser();
    const admin = createAdminSupabase();
    if (user) await claimFromCookie(admin, user.id);
    const packs = [];
    for (const p of PACKS) {
      let owned = false;
      let completed: number[] = [];
      if (user) {
        owned = isAdminUser(user.email) || (await ownsPack(admin, user.id, p.id));
        const { data } = await admin.from('pack_progress').select('day').eq('user_id', user.id).eq('pack_id', p.id);
        completed = (data || []).map((r: any) => r.day);
      }
      packs.push({ ...p, owned, completed });
    }
    return NextResponse.json({ packs, pending: !user && hasPendingPack() });
  } catch (e: any) {
    console.error('Loading packs failed', e?.message);
    return NextResponse.json({ error: 'Could not load the packs.' }, { status: 500 });
  }
}
