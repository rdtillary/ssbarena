import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BOT = /bot|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|slurp|curl|wget|headless/i;

// Records the download, then sends the browser to the APK file.
export async function GET(req: Request) {
  const res = new NextResponse(null, { status: 302, headers: { Location: '/downloads/ssb-arena.apk' } });
  if (BOT.test(req.headers.get('user-agent') || '')) return res;
  const id = cookies().get('ssb_device')?.value || crypto.randomUUID();
  res.cookies.set('ssb_device', id, { maxAge: 60 * 60 * 24 * 365, path: '/', sameSite: 'lax' });
  try {
    const { error } = await createAdminSupabase().from('app_events').insert({ kind: 'download', device_id: id });
    if (error) console.error('Saving download failed', error.message);
  } catch (err) {
    console.error('Saving download failed', err);
  }
  return res;
}
