import { NextResponse } from 'next/server';
import { createServerSupabase, getFullUser } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

export const runtime = 'nodejs';

const NEW_ACCOUNT_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
const tag = (v: unknown) => String(v || '').toLowerCase().replace(/[^\w.@+-]/g, '_').slice(0, 60) || null;

// Records which campaign link a new account came through (first touch, once per account).
export async function POST(req: Request) {
  const no = NextResponse.json({ claimed: false });
  const b = await req.json().catch(() => ({}));
  const row = {
    utm_source: tag(b?.source),
    utm_medium: tag(b?.medium),
    utm_campaign: tag(b?.campaign),
    utm_content: tag(b?.content),
  };
  if (!row.utm_source && !row.utm_campaign) return no;

  const { data: auth } = await getFullUser(createServerSupabase()); // needs created_at
  const user = auth?.user;
  if (!user) return no;
  const created = user.created_at ? new Date(user.created_at).getTime() : 0;
  if (Date.now() - created > NEW_ACCOUNT_WINDOW_MS) return no; // old accounts are not new sign-ups

  const at = Number(b?.at);
  const { error } = await createAdminSupabase()
    .from('signup_sources')
    .upsert(
      { user_id: user.id, ...row, first_seen_at: at > 0 ? new Date(at).toISOString() : null },
      { onConflict: 'user_id', ignoreDuplicates: true }
    );
  return NextResponse.json({ claimed: !error });
}
