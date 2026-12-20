import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { currentUser, isAdminUser } from '@/lib/exam-server';
import { generateCaDay } from '@/lib/ca-generate';
import { istDay } from '@/lib/current-affairs';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Called by Supabase pg_cron at 5:00 AM IST (and 5:30 as a retry). Makes today's set once;
 * calling it again does nothing, so it needs no secret. If CA_CRON_SECRET is set on the
 * server, the call must carry ?key=<secret>. The admin can add ?force=1 to rebuild today.
 */
async function handle(req: Request) {
  const params = new URL(req.url).searchParams;
  const user = await currentUser().catch(() => null);
  const isAdmin = Boolean(user && isAdminUser(user.email));
  const secret = process.env.CA_CRON_SECRET;
  if (secret && params.get('key') !== secret && !isAdmin) {
    return NextResponse.json({ error: 'Not allowed' }, { status: 401 });
  }
  const force = isAdmin && params.get('force') === '1';
  const admin = createAdminSupabase();
  const day = istDay();

  if (params.get('wait') === '1' || force) {
    return NextResponse.json(await generateCaDay(admin, day, force));
  }
  // Answer at once so the cron call never times out; the work carries on in the background.
  generateCaDay(admin, day).catch((e) => console.error('CA cron generate failed', e));
  return NextResponse.json({ day, status: 'started' });
}

export const GET = handle;
export const POST = handle;
