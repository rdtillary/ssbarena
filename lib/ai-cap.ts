import { createAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * Daily AI cap, so one user (or a bot) can't use up the free Groq/Gemini quotas for everyone.
 * Counted per IST day in public.ai_usage: signed-in users by id, guests by IP.
 * Limits (env to change): AI_CAP_GUEST=3, AI_CAP_FREE=10, AI_CAP_PRO=60 AI gradings a day.
 * Only successful gradings are counted (call countAiUse after the AI answered).
 */

const num = (v: string | undefined, d: number) => (Number(v) > 0 ? Number(v) : d);
const LIMITS = () => ({
  guest: num(process.env.AI_CAP_GUEST, 3),
  free: num(process.env.AI_CAP_FREE, 10),
  pro: num(process.env.AI_CAP_PRO, 60),
});

export type AiCap = { ok: boolean; who: string; used: number; limit: number; tier: 'guest' | 'free' | 'pro'; message?: string };

function clientIp(req: Request) {
  const h = req.headers;
  return (h.get('cf-connecting-ip') || h.get('x-forwarded-for')?.split(',')[0] || h.get('x-real-ip') || 'unknown').trim();
}

export async function checkAiCap(req: Request): Promise<AiCap> {
  const limits = LIMITS();
  try {
    const { data } = await createServerSupabase().auth.getUser();
    const user = data?.user;
    const admin = createAdminSupabase();
    let tier: AiCap['tier'] = 'guest';
    let who = `ip:${clientIp(req)}`;
    if (user) {
      who = `u:${user.id}`;
      const { data: p } = await admin.from('profiles').select('is_pro, pro_expires_at').eq('id', user.id).maybeSingle();
      const pro = Boolean(p?.is_pro && (!p?.pro_expires_at || new Date(p.pro_expires_at) > new Date()));
      tier = pro ? 'pro' : 'free';
    }
    const limit = limits[tier];
    const day = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
    const { data: row } = await admin.from('ai_usage').select('count').eq('day', day).eq('who', who).maybeSingle();
    const used = row?.count || 0;
    if (used < limit) return { ok: true, who, used, limit, tier };
    const message =
      tier === 'guest'
        ? `You have used today's ${limit} free AI checks. Sign in free to get ${limits.free} a day.`
        : tier === 'free'
          ? `You have used today's ${limit} free AI checks. They reset at midnight, or upgrade to Pro for more.`
          : `You have used today's ${limit} AI checks. They reset at midnight.`;
    return { ok: false, who, used, limit, tier, message };
  } catch (e) {
    // If the counter itself fails, let the user through rather than block practice.
    console.error('AI cap check failed', e);
    return { ok: true, who: '', used: 0, limit: 0, tier: 'guest' };
  }
}

/** Counts one AI grading against the user's day. */
export async function countAiUse(cap: AiCap) {
  if (!cap.who) return;
  try {
    await createAdminSupabase().rpc('ai_usage_bump', { p_who: cap.who });
  } catch {}
}
