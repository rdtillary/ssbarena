import { createAdminSupabase } from '@/lib/supabase/admin';
import { askAnythingReply, askAiConfigured, CANNED_REPLY } from '@/lib/ask-ai';

/** True when the user's last message has no real answer yet (none, or only an old link dump). */
export const needsReply = (last?: { sender: string; body: string }) =>
  Boolean(last && (last.sender === 'user' || CANNED_REPLY.test(last.body)));

type Admin = ReturnType<typeof createAdminSupabase>;

/**
 * Writes the "Ask Anything" reply for one user's conversation, if their last
 * message is still unanswered. Returns the inserted reply, or null.
 */
export async function replyToThread(admin: Admin, userId: string, opts: { seen?: boolean } = {}) {
  const { data: msgs } = await admin
    .from('candidate_messages')
    .select('sender, body, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(20);
  const history = (msgs || []).reverse() as { sender: 'user' | 'cadet'; body: string }[];
  if (!needsReply(history[history.length - 1])) return null;

  const { data: profile } = await admin.from('profiles').select('full_name').eq('id', userId).maybeSingle();
  const answer = await askAnythingReply(history, (profile as any)?.full_name);
  if (!answer) return null; // AI unavailable right now: retried later, no canned line.
  const body = answer.body;

  const { data, error } = await admin
    .from('candidate_messages')
    .insert({ user_id: userId, sender: 'cadet', body, read_by_admin: true, read_by_user: Boolean(opts.seen) })
    .select('id, sender, body, created_at')
    .single();
  if (error) {
    console.error('[ask] insert reply failed', error.message);
    return null;
  }
  return data;
}

let sweeping: Promise<{ replied: number; pending: number }> | null = null;
let lastSweep = 0;

/** Replies to every conversation whose last message is from the user. */
export function sweepUnanswered(opts: { force?: boolean } = {}) {
  if (sweeping) return sweeping;
  if (!opts.force && Date.now() - lastSweep < 10 * 60_000) return Promise.resolve({ replied: 0, pending: 0 });
  lastSweep = Date.now();
  sweeping = (async () => {
    const admin = createAdminSupabase();
    const latest = new Map<string, { sender: string; body: string }>();
    for (let page = 0; page < 20; page++) {
      const { data } = await admin
        .from('candidate_messages')
        .select('user_id, sender, body')
        .order('created_at', { ascending: false })
        .range(page * 1000, page * 1000 + 999);
      for (const m of data || []) if (!latest.has(m.user_id)) latest.set(m.user_id, m);
      if (!data || data.length < 1000) break;
    }
    const pending = Array.from(latest.entries()).filter(([, m]) => needsReply(m)).map(([id]) => id);
    let replied = 0;
    for (const userId of pending) {
      if (await replyToThread(admin, userId)) replied++;
      else if (!askAiConfigured()) continue;
      // Stay well under free-tier requests-per-minute limits.
      if (askAiConfigured()) await new Promise((r) => setTimeout(r, 2500));
    }
    return { replied, pending: pending.length };
  })().finally(() => {
    sweeping = null;
  });
  return sweeping;
}

// Retry for one user whose message is still unanswered (AI was busy). Once a minute at most.
const lastTry = new Map<string, number>();
export async function retryIfUnanswered(admin: Admin, userId: string) {
  if (Date.now() - (lastTry.get(userId) || 0) < 60_000) return null;
  lastTry.set(userId, Date.now());
  return replyToThread(admin, userId, { seen: true }).catch(() => null);
}
