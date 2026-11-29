import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

export const runtime = 'nodejs';

// Sent once per session by the installed app.
export async function POST(req: Request) {
  try {
    const id = String((await req.json())?.device_id || '');
    if (/^[\w-]{8,64}$/.test(id)) {
      await createAdminSupabase().from('app_events').insert({ kind: 'app_open', device_id: id });
    }
  } catch {}
  return NextResponse.json({ ok: true });
}
