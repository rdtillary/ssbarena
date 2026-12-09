'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Eye, EyeOff, Lock, PenLine, Shuffle } from 'lucide-react';
import { MAX_WRITINGS, REGIMENTS, WRITINGS, badgeHint, regimentFor, savePrefs } from '@/lib/chest';
import { useChest } from './useChest';
import { loadChestFonts } from './paint';
import { ChestPaywall } from './ChestPaywall';

/** Profile card: choose which earned writings show on the chest number, and reshuffle where they sit. */
export function ChestSettings({ onGoPro }: { onGoPro: () => void }) {
  const chest = useChest();
  const { status, earned, prefs, uid, supabase, no, pro } = chest;
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');
  const [paywall, setPaywall] = useState(false);
  useEffect(() => {
    loadChestFonts();
  }, []);
  if (status !== 'ready') return null;

  const earnedIds = new Set(earned.map((w) => w.id));
  const shownCount = earned.filter((w) => !prefs.hidden.includes(w.id)).length;
  const shownIds = new Set(chest.shown.map((w) => w.id));
  const locked = WRITINGS.filter((w) => !earnedIds.has(w.id));

  const save = async (next: typeof prefs) => {
    if (!pro) return setPaywall(true);
    chest.setPrefs(next);
    setSaving(true);
    const ok = await savePrefs(supabase, uid, next);
    setSaving(false);
    setNote(ok ? 'Saved' : 'Saved on this device');
    setTimeout(() => setNote(''), 1800);
  };

  const toggle = (id: string) => {
    const hidden = prefs.hidden.includes(id) ? prefs.hidden.filter((x) => x !== id) : [...prefs.hidden, id];
    save({ ...prefs, hidden });
  };

  return (
    <>
    <ChestPaywall open={paywall} onClose={() => setPaywall(false)} onGoPro={onGoPro} />
    <div id="chest" className="scroll-mt-20 space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-black text-white">
            <PenLine className="h-4 w-4 text-sky-400" /> Chest number {no}
            {pro && <span className="text-red-400">+</span>}
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-400">Work hard to get writings on this chest number. Every badge you earn writes something new on it.{!pro && ' Choosing and shuffling them needs Pro.'}</p>
        </div>
        <Link href="/" className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-black text-slate-950">
          View
        </Link>
      </div>

      {earned.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-700 bg-slate-950 p-4 text-center text-xs font-bold text-slate-300">
          Your chest number is still blank. Give your first test to get your name written on it.
        </p>
      ) : (
        <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
          <span>
            {Math.min(shownCount, MAX_WRITINGS)} showing · room for {MAX_WRITINGS}
          </span>
          <span className="flex items-center gap-2">
            {note && <span className="text-emerald-400">{note}</span>}
            <button
              type="button"
              disabled={saving}
              onClick={() => save({ ...prefs, seed: (prefs.seed + 1 + Math.floor(Math.random() * 97)) % 100000 })}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-slate-200 hover:border-amber-500 disabled:opacity-50"
            >
              <Shuffle className="h-3.5 w-3.5" /> Shuffle places
            </button>
          </span>
        </div>
      )}

      <label className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2">
        <span className="min-w-0">
          <span className="block text-[12px] font-black text-amber-200">Your regiment</span>
          <span className="block truncate text-[10px] text-slate-400">One regiment per chest number. Its war cry goes on your bib.</span>
        </span>
        <select
          value={regimentFor({ ...chest.ctx, regiment: prefs.regiment }, Number(no) || 0).id}
          disabled={saving}
          onChange={(e) => save({ ...prefs, regiment: e.target.value })}
          onMouseDown={(e) => {
            if (!pro) {
              e.preventDefault();
              setPaywall(true);
            }
          }}
          onTouchStart={(e) => {
            if (!pro) {
              e.preventDefault();
              setPaywall(true);
            }
          }}
          className="max-w-[46%] shrink-0 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-[12px] font-bold text-white"
        >
          {REGIMENTS.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </label>

      <div className="grid gap-1.5 sm:grid-cols-2">
        {WRITINGS.filter((w) => earnedIds.has(w.id)).map((w) => {
          const got = earnedIds.has(w.id);
          const on = got && shownIds.has(w.id);
          const noRoom = got && !on && !prefs.hidden.includes(w.id);
          const value = earned.find((e) => e.id === w.id)?.value;
          return (
            <button
              key={w.id}
              type="button"
              disabled={!got || saving}
              onClick={() => toggle(w.id)}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                on ? 'border-sky-500/40 bg-sky-500/5' : got ? 'border-slate-800 bg-slate-950' : 'border-slate-800/60 bg-slate-950/50'
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                  on ? 'bg-sky-500 text-white' : got ? 'bg-slate-800 text-slate-400' : 'bg-slate-900 text-slate-600'
                }`}
              >
                {!got ? <Lock className="h-3.5 w-3.5" /> : on ? <Check className="h-4 w-4" /> : <EyeOff className="h-3.5 w-3.5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={`block truncate text-[13px] ${got ? 'text-sky-200' : 'text-slate-500'}`}
                  style={{ fontFamily: 'ChestKalam, cursive', fontWeight: 700 }}
                >
                  {value || w.label}
                </span>
                <span className="block truncate text-[10px] text-slate-500">{got ? (on ? 'On your chest' : noRoom ? 'No room. Hide another to show it' : 'Hidden') : `Unlock: ${badgeHint(w.badge)}`}</span>
              </span>
              {got && <Eye className={`h-3.5 w-3.5 shrink-0 ${on ? 'text-sky-400' : 'text-slate-600'}`} />}
            </button>
          );
        })}
      </div>

      {locked.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">Still locked ({locked.length})</p>
          <div className="grid grid-cols-2 gap-1.5">
            {locked.map((w) => (
              <div key={w.id} className="flex items-center gap-2 rounded-lg border border-slate-800/60 bg-slate-950/50 px-2 py-1.5">
                <Lock className="h-3 w-3 shrink-0 text-slate-600" />
                <span className="min-w-0">
                  <span className="block truncate text-[11px] font-bold text-slate-400">{w.label}</span>
                  <span className="block truncate text-[10px] text-slate-600">{badgeHint(w.badge)}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
    </>
  );
}
