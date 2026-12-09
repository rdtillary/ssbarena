/** Friend invite codes: 6 characters, no look-alike letters (see supabase/migrations/20261209_friend_referrals.sql). */
export const INVITE_CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
export const INVITE_COOKIE = 'ssb_invite';
export const INVITE_STORAGE_KEY = 'ssb_arena_invite';

export const normalizeInviteCode = (code: string | null | undefined) =>
  String(code || '').trim().toUpperCase();

export const isInviteCode = (code: string | null | undefined) => INVITE_CODE_RE.test(normalizeInviteCode(code));

export interface ReferralSummary {
  code: string;
  url: string;
  joined: number;
  rewarded: number;
  days_earned: number;
  this_month: number;
  monthly_cap: number;
  reward_days: number;
  invited: { rewarded: boolean } | null;
  can_enter_code: boolean;
}

/** Why a typed code was not accepted, in words for the user. */
export const CLAIM_ERRORS: Record<string, string> = {
  unknown_code: 'That code does not exist. Check it with your friend.',
  self: 'You cannot use your own invite code.',
  too_old: 'Invite codes only work in the first 3 days after signing up.',
  already: 'You have already joined through a friend.',
  mutual: 'You invited this friend, so they cannot invite you back.',
  network_limit: 'This invite has reached its limit for your network.',
  no_account: 'Sign in first, then enter the code.',
};
export const REFERRAL_CLAIMED_EVENT = 'ssb-referral-claimed';
