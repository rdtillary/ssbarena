'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Lock } from 'lucide-react';

export const card = 'p-4 rounded-xl bg-slate-900 border border-slate-800';
export const primary = 'px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black';

export function TestShell({ title, back = '/', running, right, children }: {
  title: string;
  back?: string;
  running?: boolean;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-5">
      <div className={`flex items-center justify-between gap-3 ${card}`}>
        <Link
          href={back}
          className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1"
          onClick={(e) => {
            if (running && !window.confirm('Leave this test? Your answers will be lost.')) e.preventDefault();
          }}
        >
          <ArrowLeft className="w-4 h-4" /> {running ? 'Exit' : 'Back'}
        </Link>
        <span className="text-xs font-bold text-white truncate">{title}</span>
        <span className="font-mono font-black text-sm text-amber-400">{right}</span>
      </div>
      {children}
    </div>
  );
}

export function TestList({ tests, isPro }: { tests: { href: string; title: string; blurb: string; is_free: boolean }[]; isPro: boolean }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3.5">
      {tests.map((t) => {
        const locked = !t.is_free && !isPro;
        return (
          <div key={t.href} className={`${card} flex items-center justify-between gap-3`}>
            <div>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded ${t.is_free ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
                {t.is_free ? 'FREE' : 'PRO'}
              </span>
              <h3 className="text-sm font-bold text-white mt-1.5">{t.title}</h3>
              <p className="text-[11px] text-slate-500">{t.blurb}</p>
            </div>
            {locked ? (
              <Link href="/pricing" className="px-3.5 py-2 rounded-lg bg-slate-800 text-amber-400 text-xs font-bold flex items-center gap-1.5 shrink-0">
                <Lock className="w-3.5 h-3.5" /> Unlock
              </Link>
            ) : (
              <Link href={t.href} className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shrink-0">
                Start
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ProLocked({ title, back }: { title: string; back: string }) {
  return (
    <TestShell title={title} back={back}>
      <div className={`${card} text-center space-y-3 py-8`}>
        <Lock className="w-7 h-7 text-amber-400 mx-auto" />
        <p className="text-sm text-slate-300">This is a Pro test.</p>
        <Link href="/pricing" className={`inline-block ${primary}`}>See Pro plans</Link>
      </div>
    </TestShell>
  );
}

export function Trend({ history }: { history: { title: string; score: number; date: string }[] }) {
  if (history.length < 2) return null;
  return (
    <div className={`${card} space-y-2`}>
      <h3 className="text-sm font-black text-white">Your last attempts</h3>
      {history.slice(-6).map((h) => (
        <div key={h.date} className="flex items-center gap-2 text-xs text-slate-400">
          <span className="w-36 sm:w-56 truncate">{h.title}</span>
          <div className="flex-1 h-2 rounded bg-slate-800">
            <div className="h-2 rounded bg-amber-500" style={{ width: `${h.score}%` }} />
          </div>
          <span className="w-10 text-right text-white font-bold">{h.score}%</span>
        </div>
      ))}
    </div>
  );
}
