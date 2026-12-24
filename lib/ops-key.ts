import crypto from 'crypto';

/** True when the given key is OPS_SECRET (used by the Supabase pg_cron jobs). */
export function opsKeyOk(given: string | null) {
  const want = process.env.OPS_SECRET || '';
  if (!want || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
