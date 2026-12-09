'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ExternalLink, Eye, EyeOff, Shuffle, Trophy, Users } from 'lucide-react';
import { AnimalAvatar, AVATAR_COUNT, animalName } from '@/components/AnimalAvatar';
import { dayKey } from '@/lib/streak';
import {
  BADGES,
  dailyTasksFor,
  earnedBadges,
  pointsFor,
  POINTS,
  rankFor,
  TASKS_PER_DAY,
  type Badge,
  type MemberStats,
} from '@/lib/gamification';

const card = 'p-4 rounded-2xl bg-slate-900 border border-slate-800';

export type MyStats = MemberStats & { hidden: boolean };

/** The signed-in user's own stats, or null before the gamification SQL has been run. */
export function useMyStats(supabase: any, signedIn: boolean) {
  const [stats, setStats] = useState<MyStats | null>(null);
  const reload = useCallback(async () => {
    if (!signedIn) return setStats(null);
    const { data, error } = await supabase.rpc('my_community_row');
    setStats(!error && data?.[0] ? (data[0] as MyStats) : null);
  }, [supabase, signedIn]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { stats, setStats, reload };
}

export function BadgeDisc({ badge, earned = true, size = 'md' }: { badge: Badge; earned?: boolean; size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'w-7 h-7 text-sm' : 'w-12 h-12 text-2xl';
  return (
    <span
      title={`${badge.name}: ${badge.hint}`}
      className={`${box} inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br shadow ${
        earned ? `${badge.color} ring-2 ring-white/20` : 'from-slate-800 to-slate-900 grayscale opacity-40'
      }`}
    >
      {badge.emoji}
    </span>
  );
}

/** Avatar, points, rank and a shuffle button for the profile header. */
export function ProfileAvatar({ stats, fallback, onShuffle }: { stats: MyStats | null; fallback: string; onShuffle: () => void }) {
  if (!stats) {
    return (
      <div className="w-12 h-12 shrink-0 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center text-xl font-black uppercase">
        {fallback.charAt(0)}
      </div>
    );
  }
  return (
    <button type="button" onClick={onShuffle} title="Tap for a new avatar" className="relative shrink-0">
      <AnimalAvatar seed={stats.avatar} size={56} className="pop-in" key={stats.avatar} />
      <span className="absolute -bottom-1 -right-1 rounded-full bg-slate-950 border border-slate-700 p-1 text-amber-400">
        <Shuffle className="w-3 h-3" />
      </span>
    </button>
  );
}

export function PointsStrip({ stats }: { stats: MyStats }) {
  const points = pointsFor(stats);
  const badges = earnedBadges(stats).length;
  return (
    <div className="grid grid-cols-3 gap-2 text-center">
      {[
        { v: points.toLocaleString('en-IN'), l: 'points' },
        { v: `${stats.current_streak}🔥`, l: 'day streak' },
        { v: badges, l: 'badges' },
      ].map((x) => (
        <div key={x.l} className="rounded-xl bg-slate-950 border border-slate-800 py-2">
          <p className="text-lg font-black text-amber-400">{x.v}</p>
          <p className="text-[10px] font-bold uppercase text-slate-500">{x.l}</p>
        </div>
      ))}
    </div>
  );
}

/** Today's 4 tasks (about 30 minutes): physical, one drill and two small tasks that change daily. */
export function DailyTasksCard({ supabase, userId, onChange }: { supabase: any; userId: string; onChange: () => void }) {
  const today = dayKey(new Date());
  const tasks = dailyTasksFor(today);
  const [done, setDone] = useState<Set<string> | null>(null);
  const [busy, setBusy] = useState('');
  const [burst, setBurst] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('daily_task_done').select('task').eq('user_id', userId).eq('day', today);
    setDone(error ? null : new Set((data || []).map((r: any) => r.task)));
  }, [supabase, userId, today]);

  useEffect(() => {
    load();
  }, [load]);

  if (!done) return null;
  const count = tasks.filter((t) => done.has(t.key)).length;
  const minutes = tasks.reduce((n, t) => n + t.minutes, 0);

  const mark = async (key: string) => {
    if (done.has(key) || busy) return;
    setBusy(key);
    const { error } = await supabase.rpc('complete_daily_task', { p_task: key });
    setBusy('');
    if (error) return;
    setDone(new Set([...Array.from(done), key]));
    setBurst(key);
    setTimeout(() => setBurst(''), 1200);
    onChange();
  };

  return (
    <div className={`${card} space-y-3`}>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-black text-white">Today&apos;s tasks</h2>
          <p className="text-[11px] text-slate-400">About {minutes} minutes. +{POINTS.task} points each, +{POINTS.fullDay} bonus for all {TASKS_PER_DAY}.</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-black ${count === tasks.length ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-amber-400'}`}>
          {count}/{tasks.length}
        </span>
      </div>
      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500" style={{ width: `${(count / tasks.length) * 100}%` }} />
      </div>
      {tasks.map((t) => {
        const ok = done.has(t.key);
        return (
          <div key={t.key} className={`relative flex items-start gap-3 rounded-xl border p-3 ${ok ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-slate-800 bg-slate-950'}`}>
            <span className="text-2xl leading-none">{t.emoji}</span>
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-bold ${ok ? 'text-emerald-300' : 'text-white'}`}>
                {t.title} <span className="text-[10px] font-bold text-slate-500">• {t.minutes} min</span>
              </p>
              <p className="text-[11px] text-slate-400">{t.detail}</p>
              {t.href && !ok && (
                <Link href={t.href} className="mt-1 inline-flex items-center gap-1 text-[11px] font-black text-amber-400">
                  Start <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>
            {ok ? (
              <span className="pop-in flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-slate-950">
                <Check className="w-5 h-5" />
              </span>
            ) : t.auto ? (
              <span className="shrink-0 rounded-lg bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-400">Auto</span>
            ) : (
              <button
                type="button"
                onClick={() => mark(t.key)}
                disabled={busy === t.key}
                className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-black text-slate-950 disabled:opacity-50"
              >
                {busy === t.key ? '...' : 'Done'}
              </button>
            )}
            {burst === t.key && (
              <span className="float-up pointer-events-none absolute right-3 top-0 text-sm font-black text-amber-400">+{POINTS.task}</span>
            )}
          </div>
        );
      })}
      {count === tasks.length && (
        <p className="pop-in text-center text-xs font-black text-emerald-400">All done for today. Come back tomorrow for new tasks!</p>
      )}
    </div>
  );
}

export function BadgesCard({ stats }: { stats: MemberStats }) {
  const points = pointsFor(stats);
  const earned = new Set(earnedBadges(stats).map((b) => b.id));
  const sorted = [...BADGES].sort((a, b) => Number(earned.has(b.id)) - Number(earned.has(a.id)));
  return (
    <div className={`${card} space-y-3`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-400" />
          <div>
            <p className="text-sm font-black text-white">{rankFor(points)}</p>
            <p className="text-[11px] text-slate-400">{points.toLocaleString('en-IN')} points</p>
          </div>
        </div>
        <span className="text-xs font-bold text-slate-400">
          {earned.size}/{BADGES.length} badges
        </span>
      </div>
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
        {sorted.map((b) => (
          <div key={b.id} className="flex flex-col items-center gap-1 text-center">
            <BadgeDisc badge={b} earned={earned.has(b.id)} />
            <p className={`text-[10px] font-bold leading-tight ${earned.has(b.id) ? 'text-white' : 'text-slate-600'}`}>{b.name}</p>
            <p className="text-[9px] leading-tight text-slate-500">{b.hint}</p>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-slate-500">
        Points: PPDT {POINTS.ppdt}, other tests {POINTS.test}, daily task {POINTS.task}, active day {POINTS.activeDay}, each badge {POINTS.badge}.
      </p>
    </div>
  );
}

/** Community link and the "hide me" switch. */
export function CommunityCard({ stats, supabase, onChange }: { stats: MyStats; supabase: any; onChange: (s: MyStats) => void }) {
  const [saving, setSaving] = useState(false);
  const toggle = async () => {
    setSaving(true);
    const { error } = await supabase.rpc('set_community_prefs', { p_avatar: null, p_hidden: !stats.hidden });
    setSaving(false);
    if (!error) onChange({ ...stats, hidden: !stats.hidden });
  };
  return (
    <div className={`${card} space-y-3`}>
      <div className="flex items-center gap-3">
        <Users className="w-5 h-5 shrink-0 text-amber-400" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black text-white">SSB Arena community</p>
          <p className="text-[11px] text-slate-400">
            {stats.hidden
              ? 'You are hidden. Others cannot see you on the community page or the live feed.'
              : `Others see you as "${stats.name}" with your ${animalName(stats.avatar).toLowerCase()} avatar, points and badges. Never your email or phone.`}
          </p>
        </div>
        <Link href="/community" className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-black text-slate-950">
          Open
        </Link>
      </div>
      <button
        type="button"
        onClick={toggle}
        disabled={saving}
        className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-bold text-slate-300 disabled:opacity-50"
      >
        <span className="flex items-center gap-2">
          {stats.hidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          Hide me from the community and the feed
        </span>
        <span className={`relative h-5 w-9 rounded-full transition ${stats.hidden ? 'bg-amber-500' : 'bg-slate-700'}`}>
          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${stats.hidden ? 'left-[18px]' : 'left-0.5'}`} />
        </span>
      </button>
    </div>
  );
}

export const randomAvatar = (current: number) => {
  let n = current;
  while (n % AVATAR_COUNT === current % AVATAR_COUNT) n = Math.floor(Math.random() * 1000);
  return n;
};
