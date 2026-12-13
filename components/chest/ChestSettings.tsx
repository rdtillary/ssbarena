'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Lock, PenLine, Shield, Shuffle } from 'lucide-react';
import { MAX_WRITINGS, REGIMENTS, WRITINGS, badgeHint, regimentFor, savePrefs } from '@/lib/chest';
import { useChest } from './useChest';
import { layout, loadChestFonts, paintBase, paintFront } from './paint';
import { ChestPaywall } from './ChestPaywall';

const DOODLE_ICON: Record<string, string> = {
  star: '★',
  flame: '🔥',
  bolt: '⚡',
  crown: '👑',
  target: '🎯',
  mic: '🎤',
  dumbbell: '🏋️',
  flag: '🚩',
  check: '☑',
  heart: '♥',
};

/** Profile card: a live mini bib plus pen-style chips to choose which earned writings go on it. */
export function ChestSettings({ onGoPro }: { onGoPro: () => void }) {
  const chest = useChest();
  const { status, earned, prefs, uid, supabase, no, pro, shown } = chest;
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');
  const [paywall, setPaywall] = useState(false);
  const [showLocked, setShowLocked] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);

  // live mini bib
  const key = shown.map((w) => `${w.id}:${w.value}`).join('|') + `#${prefs.seed}#${no}#${pro}`;
  useEffect(() => {
    if (status !== 'ready' || !preview.current) return;
    let off = false;
    loadChestFonts().then(() => {
      const c = preview.current;
      if (off || !c) return;
      try {
        const base = paintBase(c.width, no, pro, Number(no) || 1);
        paintFront(c, base, layout(shown, no, pro, prefs.seed));
      } catch {}
    });
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, key]);

  if (status !== 'ready') return null;

  const shownIds = new Set(shown.map((w) => w.id));
  const earnedIds = new Set(earned.map((w) => w.id));
  const locked = WRITINGS.filter((w) => !earnedIds.has(w.id));
  const full = shown.length >= MAX_WRITINGS;
  const regiment = regimentFor({ ...chest.ctx, regiment: prefs.regiment }, Number(no) || 0);

  const flash = (t: string) => {
    setNote(t);
    setTimeout(() => setNote(''), 1800);
  };

  const save = async (next: typeof prefs) => {
    if (!pro) return setPaywall(true);
    chest.setPrefs(next);
    setSaving(true);
    const ok = await savePrefs(supabase, uid, next);
    setSaving(false);
    flash(ok ? 'Saved' : 'Saved on this device');
  };

  const toggle = (id: string) => {
    if (!pro) return setPaywall(true);
    if (shownIds.has(id)) return save({ ...prefs, hidden: [...prefs.hidden, id] });
    if (full) return flash(`Bib is full (${MAX_WRITINGS}). Take one off first.`);
    save({ ...prefs, hidden: prefs.hidden.filter((x) => x !== id) });
  };

  const gate = (e: React.SyntheticEvent) => {
    if (!pro) {
      e.preventDefault();
      setPaywall(true);
    }
  };

  return (
    <>
      <ChestPaywall open={paywall} onClose={() => setPaywall(false)} onGoPro={onGoPro} />
      <div id="chest" className="scroll-mt-20 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        {/* header: mini bib + controls */}
        <div className="flex gap-3 bg-[radial-gradient(120%_120%_at_0%_0%,rgba(245,158,11,0.10),transparent_60%)] p-3">
          <Link href="/" title="View in 3D" className="relative shrink-0">
            <canvas ref={preview} width={360} height={468} className="h-[116px] w-[90px] drop-shadow-[0_6px_14px_rgba(0,0,0,0.5)]" />
          </Link>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-black text-white">
                <PenLine className="h-4 w-4 text-sky-400" /> No. {no}
                {pro && <span className="text-red-400">+</span>}
              </h2>
              <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-black text-sky-300">
                {shown.length}/{MAX_WRITINGS} on bib
              </span>
            </div>
            {/* fill meter: one tick per slot */}
            <div className="flex gap-0.5">
              {Array.from({ length: MAX_WRITINGS }, (_, i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full ${i < shown.length ? 'bg-sky-500' : 'bg-slate-800'}`} />
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <label className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/5 px-2 py-1">
                <Shield className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <select
                  aria-label="Your regiment"
                  value={regiment.id}
                  disabled={saving}
                  onChange={(e) => save({ ...prefs, regiment: e.target.value })}
                  onMouseDown={gate}
                  onTouchStart={gate}
                  className="min-w-0 flex-1 truncate bg-transparent text-[11px] font-bold text-amber-100 outline-none"
                >
                  {REGIMENTS.map((r) => (
                    <option key={r.id} value={r.id} className="bg-slate-900">
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                title="Shuffle places"
                aria-label="Shuffle places"
                disabled={saving}
                onClick={() => save({ ...prefs, seed: (prefs.seed + 1 + Math.floor(Math.random() * 97)) % 100000 })}
                className="shrink-0 rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-200 hover:border-amber-500 disabled:opacity-50"
              >
                <Shuffle className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="h-3 text-[10px] leading-3 text-slate-500">
              {note ? <span className="font-bold text-emerald-400">{note}</span> : pro ? 'Tap a writing to put it on or take it off.' : 'Work hard to earn writings. Choosing them needs Pro.'}
            </p>
          </div>
        </div>

        {/* earned writings as pen chips */}
        <div className="border-t border-slate-800 p-3">
          {earned.length === 0 ? (
            <p className="text-center text-xs font-bold text-slate-400">Still blank. Give your first test to get your name on it.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {earned.map((w) => {
                const on = shownIds.has(w.id);
                return (
                  <button
                    key={w.id}
                    type="button"
                    disabled={saving}
                    onClick={() => toggle(w.id)}
                    title={on ? 'On your bib. Tap to take it off.' : 'Not on your bib. Tap to put it on.'}
                    className={`rounded-full border px-2.5 py-1 text-[13px] leading-tight transition active:scale-95 ${
                      on
                        ? 'border-sky-400/60 bg-[#f4f2ec] text-[#1e3a9e] shadow-[0_2px_8px_-2px_rgba(56,189,248,0.5)]'
                        : 'border-dashed border-slate-700 bg-transparent text-slate-500 hover:border-slate-500 hover:text-slate-300'
                    }`}
                    style={{ fontFamily: 'ChestKalam, cursive', fontWeight: 700 }}
                  >
                    {w.doodle ? `${DOODLE_ICON[w.doodle] || '✎'} ${w.label.replace(' doodle', '')}` : w.id === 'warcry' ? `⚔ ${w.value}` : w.value}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* locked: collapsed by default */}
        {locked.length > 0 && (
          <div className="border-t border-slate-800">
            <button
              type="button"
              onClick={() => setShowLocked((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-black uppercase tracking-wider text-slate-500 hover:text-slate-300"
            >
              <span className="flex items-center gap-1.5">
                <Lock className="h-3 w-3" /> {locked.length} more to earn
              </span>
              <ChevronDown className={`h-4 w-4 transition ${showLocked ? 'rotate-180' : ''}`} />
            </button>
            {showLocked && (
              <div className="flex flex-wrap gap-1.5 px-3 pb-3">
                {locked.map((w) => (
                  <span
                    key={w.id}
                    title={badgeHint(w.badge)}
                    className="flex items-center gap-1 rounded-full border border-slate-800 bg-slate-950/60 px-2 py-1 text-[10px] text-slate-500"
                  >
                    <Lock className="h-2.5 w-2.5" />
                    <span className="font-bold text-slate-400">{w.label}</span>
                    <span className="text-slate-600">· {badgeHint(w.badge)}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
