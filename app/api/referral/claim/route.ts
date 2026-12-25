import { NextResponse } from 'next/server';
import { cookies, headers } from 'next/headers';
import crypto from 'crypto';
import { createServerSupabase, getFullUser } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { INVITE_COOKIE, isInviteCode, normalizeInviteCode } from '@/lib/friend-referral';

export const runtime = 'nodejs';

const NEW_ACCOUNT_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

/** Links a creator's /r/<code> visitor to the creator. Returns whether it linked. */
async function claimCreator(admin: any, user: any, code: string) {
  const created = user.created_at ? new Date(user.created_at).getTime() : 0;
  if (Date.now() - created > NEW_ACCOUNT_WINDOW_MS) return false;

  const { data: creator } = await admin
    .from('creators')
    .select('id, email, active')
    .eq('code', code)
    .maybeSingle();
  if (!creator || !creator.active) return false;
  if (creator.email && user.email && creator.email.toLowerCase() === user.email.toLowerCase()) return false;

  const { error } = await admin
    .from('referrals')
    .upsert({ user_id: user.id, creator_id: creator.id }, { onConflict: 'user_id', ignoreDuplicates: true });
  return !error;
}

/** A hash of the network address, so many invites from one network can be limited without storing IPs. */
function ipHash() {
  const ip = (headers().get('x-forwarded-for') || '').split(',')[0].trim() || headers().get('x-real-ip') || '';
  if (!ip) return null;
  const salt = process.env.SUPABASE_SERVICE_ROLE_KEY || 'ssb-arena';
  return crypto.createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);
}

// Called after sign-in (components/ReferralClaim.tsx) and when a user types a friend's code.
// Body (optional): { inviteCode } — a friend's code typed by the user.
export async function POST(req: Request) {
  const jar = cookies();
  const creatorCode = jar.get('ssb_ref')?.value?.toLowerCase();
  let typed = '';
  try {
    typed = normalizeInviteCode((await req.json())?.inviteCode);
  } catch {}
  const inviteCode = typed || normalizeInviteCode(jar.get(INVITE_COOKIE)?.value);

  const empty = NextResponse.json({ claimed: false });
  if (!creatorCode && !inviteCode) return empty;

  const supabase = createServerSupabase();
  const { data: auth } = await getFullUser(supabase); // needs created_at
  const user = auth?.user;
  if (!user) return typed ? NextResponse.json({ friend: 'no_account' }, { status: 401 }) : empty;

  const admin = createAdminSupabase();
  let claimed = false;
  if (creatorCode) claimed = await claimCreator(admin, user, creatorCode);

  let friend: string | undefined;
  if (inviteCode) {
    if (!isInviteCode(inviteCode)) {
      friend = 'unknown_code';
    } else {
      const { data, error } = await admin.rpc('claim_friend_invite', {
        p_user: user.id,
        p_code: inviteCode,
        p_ip_hash: ipHash(),
      });
      if (error) console.error('claim_friend_invite failed', error.message);
      friend = error ? 'error' : String(data);
    }
  }

  const res = NextResponse.json({ claimed, friend });
  if (creatorCode) res.cookies.set('ssb_ref', '', { maxAge: 0, path: '/' });
  // Keep the invite cookie only if the database was not ready, so it can be tried again later.
  if (!typed && inviteCode && friend !== 'error') res.cookies.set(INVITE_COOKIE, '', { maxAge: 0, path: '/' });
  return res;
}
