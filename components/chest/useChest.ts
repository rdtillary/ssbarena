'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { earnedBadges, pointsFor, rankFor, type MemberStats } from '@/lib/gamification';
import { dayKey, streaks } from '@/lib/streak';
import {
  DEMO,
  DEMO_HIDDEN,
  MAX_WRITINGS,
  earnedWritings,
  emptyStats,
  provisionalChestNo,
  readPrefs,
  type ChestCtx,
  type ChestPrefs,
} from '@/lib/chest';

export type ChestData = {
  status: 'loading' | 'guest' | 'ready';
  uid: string;
  no: string;
  /** True until the chest_no column exists (SQL not run yet). */
  provisional: boolean;
  pro: boolean;
  ctx: ChestCtx;
  prefs: ChestPrefs;
  rank: string;
  badges: number;
};

/** Stats from raw tables when my_community_row() is not there yet. */
async function fallbackStats(supabase: any, uid: string, joined: string, isPro: boolean): Promise<MemberStats> {
  const s = emptyStats(joined, isPro);
  const [a, l, d] = await Promise.all([
    supabase.from('user_attempts').select('attempt_type').eq('user_id', uid),
    supabase.from('lecturette_attempts').select('id').eq('user_id', uid),
    supabase.from('user_activity_days').select('day').eq('user_id', uid),
  ]);
  for (const r of a.data || []) {
    const k = String(r.attempt_type || '').toLowerCase() as keyof MemberStats;
    if (k in s && typeof (s as any)[k] === 'number') (s as any)[k] += 1;
  }
  s.lecturette = (l.data || []).length;
  const days = (d.data || []).map((r: any) => r.day);
  const st = streaks(days, dayKey(new Date()));
  s.active_days = st.total;
  s.best_streak = st.best;
  s.current_streak = st.current;
  return s;
}

export function useChest() {
  const [supabase] = useState(() => createClient());
  const [data, setData] = useState<ChestData>({
    status: 'loading',
    uid: '',
    no: '',
    provisional: false,
    pro: false,
    ctx: DEMO.ctx,
    prefs: { hidden: [], seed: 0 },
    rank: 'Cadet',
    badges: 0,
  });

  const load = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser();
    const u = auth?.user;
    if (!u) {
      setData((d) => ({ ...d, status: 'guest', uid: '', no: String(DEMO.no), pro: DEMO.pro, ctx: DEMO.ctx, prefs: { hidden: DEMO_HIDDEN, seed: 3 } }));
      return;
    }
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', u.id).maybeSingle();
    const pro = Boolean(profile?.is_pro && (!profile.pro_expires_at || new Date(profile.pro_expires_at) > new Date()));
    const joined = profile?.created_at || u.created_at || new Date().toISOString();
    const rpc = await supabase.rpc('my_community_row');
    const stats: MemberStats = !rpc.error && rpc.data?.[0] ? { ...rpc.data[0], is_pro: pro } : await fallbackStats(supabase, u.id, joined, pro);
    const has = profile && profile.chest_no != null;
    setData({
      status: 'ready',
      uid: u.id,
      no: String(has ? profile.chest_no : provisionalChestNo(u.id)),
      provisional: !has,
      pro,
      ctx: { name: profile?.full_name || '', stats },
      prefs: readPrefs(profile, u.id),
      rank: rankFor(pointsFor(stats)),
      badges: earnedBadges(stats).length,
    });
  }, [supabase]);

  useEffect(() => {
    load();
    const { data: sub } = supabase.auth.onAuthStateChange((ev: string) => {
      if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') load();
    });
    const onPrefs = (e: Event) => setData((d) => ({ ...d, prefs: (e as CustomEvent).detail }));
    window.addEventListener('chest-prefs', onPrefs);
    return () => {
      sub?.subscription?.unsubscribe();
      window.removeEventListener('chest-prefs', onPrefs);
    };
  }, [load, supabase]);

  const earned = useMemo(
    () => earnedWritings({ ...data.ctx, regiment: data.prefs.regiment, no: Number(data.no) || 0 }),
    [data.ctx, data.prefs.regiment, data.no]
  );
  const shown = useMemo(() => earned.filter((w) => !data.prefs.hidden.includes(w.id)).slice(0, MAX_WRITINGS), [earned, data.prefs.hidden]);

  return { ...data, supabase, earned, shown, setPrefs: (prefs: ChestPrefs) => setData((d) => ({ ...d, prefs })), reload: load };
}
