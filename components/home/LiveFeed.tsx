'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimalAvatar } from '@/components/AnimalAvatar';
import { feedText, timeAgo, type FeedEvent } from '@/lib/gamification';

const SHOW_MS = 4000;
const POLL_MS = 30000;
const keyOf = (e: FeedEvent) => `${e.at}|${e.kind}|${e.name}`;

/**
 * One line of real activity at a time. New events are shown first as they arrive;
 * when nothing new is happening it cycles through recent real events.
 */
export function LiveFeed() {
  const [events, setEvents] = useState<FeedEvent[]>([]);
  const [current, setCurrent] = useState<FeedEvent | null>(null);
  const [tick, setTick] = useState(0);
  const queue = useRef<FeedEvent[]>([]);
  const seen = useRef<Set<string>>(new Set());
  const index = useRef(0);

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const res = await fetch('/api/feed');
        if (!res.ok) return;
        const { events: list } = (await res.json()) as { events: FeedEvent[] };
        if (!live || !Array.isArray(list)) return;
        const fresh = list.filter((e) => !seen.current.has(keyOf(e)));
        // Only the ones that arrive after the first load count as "new".
        if (seen.current.size > 0) queue.current.push(...fresh.reverse());
        list.forEach((e) => seen.current.add(keyOf(e)));
        setEvents((old) => (old.map(keyOf).join() === list.map(keyOf).join() ? old : list));
      } catch {}
    };
    load();
    const id = setInterval(() => document.visibilityState === 'visible' && load(), POLL_MS);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (events.length === 0) return;
    const next = () => {
      const fromQueue = queue.current.shift();
      if (fromQueue) return setCurrent(fromQueue);
      setCurrent(events[index.current % events.length]);
      index.current += 1;
    };
    next();
    const id = setInterval(() => {
      next();
      setTick((t) => t + 1);
    }, SHOW_MS);
    return () => clearInterval(id);
  }, [events]);

  if (!current) return null;
  const recent = Date.now() - Date.parse(current.at) < 2 * 3600 * 1000;

  return (
    <Link
      href="/community"
      className="live-feed flex w-full max-w-md items-center gap-2.5 rounded-2xl border border-slate-700 bg-slate-900/80 px-3 py-2 hover:border-amber-500/60 md:w-[26rem]"
      aria-live="polite"
      title="See the SSB Arena community"
    >
      <span className="relative flex h-2.5 w-2.5 shrink-0">
        {recent && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />}
        <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${recent ? 'bg-red-500' : 'bg-emerald-500'}`} />
      </span>
      <span key={`${keyOf(current)}-${tick}`} className="feed-line flex min-w-0 flex-1 items-center gap-2">
        <AnimalAvatar seed={current.avatar} size={26} />
        <span className="min-w-0 flex-1 truncate text-xs text-slate-300">
          <b className="text-white">{current.name}</b> {feedText(current)}
        </span>
        <span className="shrink-0 text-[10px] font-bold text-slate-500">{timeAgo(current.at)}</span>
      </span>
    </Link>
  );
}
