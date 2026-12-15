'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Crown, Flame, Search, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Logo } from '@/components/Logo';
import { AnimalAvatar } from '@/components/AnimalAvatar';
import { BadgeDisc } from '@/components/Gamify';
import { LiveFeed } from '@/components/home/LiveFeed';
import { BADGES, rankFor, type MemberStats } from '@/lib/gamification';

type Member = MemberStats & { points: number; badges: string[] };
type Sort = 'points' | 'streak' | 'badges' | 'new';

const BADGE_BY_ID = Object.fromEntries(BADGES.map((b) => [b.id, b]));
const PAGE = 60;

const SORTS: { id: Sort; label: string }[] = [
  { id: 'points', label: 'Top points' },
  { id: 'streak', label: 'Streak' },
  { id: 'badges', label: 'Badges' },
  { id: 'new', label: 'Newest' },
];

export default function CommunityPage() {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('points');
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<Member | null>(null);

  useEffect(() => {
    fetch('/api/community')
      .then((r) => (r.ok ? r.json() : { members: [] }))
      .then((d) => setMembers(d.members || []))
      .catch(() => setMembers([]));
    const supabase = createClient();
    supabase.rpc('my_community_row').then(({ data }: any) => setMe(data?.[0]?.handle || null));
  }, []);

  const ranked = useMemo(() => {
    const list = [...(members || [])];
    const by: Record<Sort, (a: Member, b: Member) => number> = {
      points: (a, b) => b.points - a.points,
      streak: (a, b) => b.current_streak - a.current_streak || b.best_streak - a.best_streak || b.points - a.points,
      badges: (a, b) => b.badges.length - a.badges.length || b.points - a.points,
      new: (a, b) => Date.parse(b.joined_at) - Date.parse(a.joined_at),
    };
    return list.sort(by[sort]);
  }, [members, sort]);

  const pointRank = useMemo(() => {
    const m = new Map<string, number>();
    [...(members || [])].sort((a, b) => b.points - a.points).forEach((x, i) => m.set(x.handle, i + 1));
    return m;
  }, [members]);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? ranked.filter((m) => m.name.toLowerCase().includes(q) || (m.handle.startsWith('@') && m.handle.includes(q.replace(/^@/, ''))))
    : ranked;
  const top = sort === 'points' && !q ? ranked.slice(0, 3) : [];
  const mine = me ? members?.find((m) => m.handle === me) : undefined;

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-30 bg-[#090D16]/95 backdrop-blur border-b border-slate-800">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-slate-400 hover:text-white text-sm font-bold">
            <ArrowLeft className="w-4 h-4" /> Home
          </Link>
          <Logo compact />
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6 space-y-4">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-black text-white">SSB Arena Community</h1>
          <p className="text-sm text-slate-400">
            {members ? `${members.length.toLocaleString('en-IN')} cadets` : 'Loading cadets'} training for the SSB. Earn points with tests and daily tasks.
          </p>
        </div>

        <div className="flex justify-center">
          <LiveFeed />
        </div>

        {mine && (
          <div
            role="button"
            tabIndex={0}
            onClick={() => setOpen(mine)}
            onKeyDown={(e) => e.key === 'Enter' && setOpen(mine)}
            className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-amber-500/50 bg-amber-500/10 p-3 text-left"
          >
            <AnimalAvatar seed={mine.avatar} size={44} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-black text-white truncate">You • #{pointRank.get(mine.handle)}</p>
              <p className="text-[11px] text-slate-300">
                {mine.points.toLocaleString('en-IN')} points • {mine.badges.length} badges • {mine.current_streak}-day streak
              </p>
            </div>
            <Link href="/profile" onClick={(e) => e.stopPropagation()} className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-black text-slate-950">
              My tasks
            </Link>
          </div>
        )}

        {top.length === 3 && (
          <div className="grid grid-cols-3 items-end gap-2">
            {[top[1], top[0], top[2]].map((m, i) => {
              const place = [2, 1, 3][i];
              return (
                <button
                  key={m.handle}
                  type="button"
                  onClick={() => setOpen(m)}
                  className={`flex flex-col items-center gap-1 rounded-2xl border p-3 ${
                    place === 1 ? 'border-amber-400/60 bg-gradient-to-b from-amber-500/20 to-slate-900 pb-6' : 'border-slate-800 bg-slate-900'
                  }`}
                >
                  {place === 1 && <Crown className="w-5 h-5 text-amber-400" />}
                  <AnimalAvatar seed={m.avatar} size={place === 1 ? 64 : 48} />
                  <p className="w-full truncate text-xs font-black text-white">{m.name}</p>
                  <p className="text-[11px] font-black text-amber-400">{m.points.toLocaleString('en-IN')} pts</p>
                  <span className="text-[10px] font-bold text-slate-500">#{place}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3">
          <Search className="w-4 h-4 text-slate-500" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="Search cadets by name or @username"
            className="h-10 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SORTS.map((s) => (
            <button
              key={s.id}
              onClick={() => {
                setSort(s.id);
                setLimit(PAGE);
              }}
              className={`px-3 py-1 rounded-full text-[11px] font-black ${sort === s.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-400 border border-slate-800'}`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {members === null ? (
          <p className="py-10 text-center text-sm text-slate-400">Loading the community...</p>
        ) : filtered.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">{q ? 'No cadet with that name.' : 'The community opens soon.'}</p>
        ) : (
          <div className="space-y-2">
            {filtered.slice(0, limit).map((m) => (
              <button
                key={m.handle}
                type="button"
                onClick={() => setOpen(m)}
                className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left hover:border-amber-500/50 ${
                  m.handle === me ? 'border-amber-500/50 bg-amber-500/5' : 'border-slate-800 bg-slate-900'
                }`}
              >
                <span className="w-7 shrink-0 text-center text-xs font-black text-slate-500">#{pointRank.get(m.handle)}</span>
                <AnimalAvatar seed={m.avatar} size={42} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-white">
                    {m.name} {m.is_pro && <span className="ml-1 rounded bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-black text-cyan-300">PRO</span>}
                  </p>
                  {m.handle.startsWith('@') && <p className="truncate text-[11px] text-slate-500">{m.handle}</p>}
                  <div className="mt-1 flex items-center gap-1 overflow-hidden">
                    {m.badges.slice(0, 5).map((id) => BADGE_BY_ID[id] && <BadgeDisc key={id} badge={BADGE_BY_ID[id]} size="sm" />)}
                    {m.badges.length > 5 && <span className="text-[10px] font-bold text-slate-400">+{m.badges.length - 5}</span>}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-black text-amber-400">{m.points.toLocaleString('en-IN')}</p>
                  <p className="flex items-center justify-end gap-0.5 text-[10px] font-bold text-slate-500">
                    <Flame className={`w-3 h-3 ${m.current_streak ? 'text-orange-400' : ''}`} />
                    {m.current_streak}
                  </p>
                </div>
              </button>
            ))}
            {filtered.length > limit && (
              <button
                type="button"
                onClick={() => setLimit((l) => l + PAGE)}
                className="w-full rounded-xl border border-slate-800 bg-slate-900 py-2.5 text-xs font-black text-slate-300"
              >
                Show more cadets ({filtered.length - limit} left)
              </button>
            )}
          </div>
        )}

        <p className="pt-2 text-center text-[11px] text-slate-500">
          Only names, usernames, avatars, points and badges are shown here. To hide yourself, open your profile and switch on &quot;Hide me&quot;.
        </p>
      </main>

      {open && <MemberSheet member={open} rank={pointRank.get(open.handle) || 0} onClose={() => setOpen(null)} />}
    </div>
  );
}

function MemberSheet({ member: m, rank, onClose }: { member: Member; rank: number; onClose: () => void }) {
  const earned = new Set(m.badges);
  const stats = [
    { l: 'PPDT', v: m.ppdt },
    { l: 'OIR', v: m.oir },
    { l: 'WAT', v: m.wat },
    { l: 'SRT', v: m.srt },
    { l: 'TAT', v: m.tat },
    { l: 'Lecturette', v: m.lecturette },
    { l: 'Mock tests', v: m.mock },
    { l: 'Daily tasks', v: m.tasks },
    { l: 'Physical days', v: m.physical },
  ];
  const joined = new Date(m.joined_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="pop-in max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-800 bg-slate-950 p-5 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-end">
          <button onClick={onClose} aria-label="Close" className="p-1 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex flex-col items-center text-center">
          <AnimalAvatar seed={m.avatar} size={84} />
          <h2 className="mt-2 text-lg font-black text-white">{m.name}</h2>
          {m.handle.startsWith('@') && <p className="text-xs font-bold text-slate-400">{m.handle}</p>}
          <p className="text-xs font-bold text-amber-400">
            {rankFor(m.points)} • #{rank} • {m.points.toLocaleString('en-IN')} points
          </p>
          <p className="text-[11px] text-slate-500">
            Joined {joined}
            {m.is_pro ? ' • Pro' : ''}
          </p>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            { v: `${m.current_streak}🔥`, l: 'streak' },
            { v: m.best_streak, l: 'best streak' },
            { v: m.best_olq != null ? `${m.best_olq}%` : '–', l: 'best OLQ' },
          ].map((x) => (
            <div key={x.l} className="rounded-xl border border-slate-800 bg-slate-900 py-2">
              <p className="text-base font-black text-white">{x.v}</p>
              <p className="text-[10px] font-bold uppercase text-slate-500">{x.l}</p>
            </div>
          ))}
        </div>
        <h3 className="mt-4 text-xs font-black uppercase text-slate-400">Badges ({earned.size})</h3>
        <div className="mt-2 grid grid-cols-4 gap-3">
          {BADGES.filter((b) => earned.has(b.id)).map((b) => (
            <div key={b.id} className="flex flex-col items-center gap-1 text-center">
              <BadgeDisc badge={b} />
              <p className="text-[10px] font-bold leading-tight text-white">{b.name}</p>
            </div>
          ))}
        </div>
        <h3 className="mt-4 text-xs font-black uppercase text-slate-400">Activity</h3>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          {stats.map((s) => (
            <div key={s.l} className="rounded-lg bg-slate-900 py-1.5">
              <p className="text-sm font-black text-white">{s.v}</p>
              <p className="text-[10px] text-slate-500">{s.l}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
