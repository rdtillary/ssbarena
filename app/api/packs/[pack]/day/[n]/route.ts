import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { currentUser, isAdminUser } from '@/lib/exam-server';
import { ownsPack } from '@/lib/pack-server';
import { getPack } from '@/lib/packs';
import { englishDay } from '@/lib/english-pack-data';

export const dynamic = 'force-dynamic';

// A day's content. Only sent to the owner (or on a free sample day), so it never sits in the browser bundle.
export async function GET(_req: Request, { params }: { params: { pack: string; n: string } }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Please sign in first' }, { status: 401 });

  const pack = getPack(params.pack);
  const n = Number(params.n);
  if (!pack || !Number.isInteger(n) || n < 1 || n > pack.days) {
    return NextResponse.json({ error: 'Day not found.' }, { status: 404 });
  }

  try {
    if (!pack.freeDays.includes(n) && !isAdminUser(user.email)) {
      const admin = createAdminSupabase();
      if (!(await ownsPack(admin, user.id, pack.id))) {
        return NextResponse.json({ error: 'Buy this pack to open this day.', packId: pack.id }, { status: 402 });
      }
    }
    const day = pack.id === 'english-30' ? englishDay(n) : null;
    if (!day) return NextResponse.json({ error: 'Day not found.' }, { status: 404 });
    return NextResponse.json({ day });
  } catch (e: any) {
    console.error('Loading pack day failed', e?.message);
    return NextResponse.json({ error: 'Could not load this day.' }, { status: 500 });
  }
}
