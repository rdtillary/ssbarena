'use client';

import React from 'react';
import { TestShell, TestList, card } from '@/components/TestShell';
import { CSSS_MOCKS, CSSS_DRILLS, DOMAINS } from '@/lib/csss';
import { usePro } from '@/lib/use-pro';

const toRow = (t: (typeof CSSS_MOCKS)[number]) => ({ href: `/csss/${t.id}`, title: t.title, blurb: t.blurb, is_free: t.is_free });

export default function CsssHome() {
  const { isPro } = usePro();
  return (
    <TestShell title="CSSS">
      <div className={`${card} space-y-2`}>
        <h1 className="text-xl font-black text-white">CSSS Cognitive Battery</h1>
        <p className="text-sm text-slate-300">
          Computerized Stage 1 Selection System practice. Timed questions, no going back, instant result.
        </p>
        <p className="text-xs text-slate-400">
          Keys: <b>→</b> moves between options, <b>←</b> locks your answer. On a phone, use the on-screen arrows.
        </p>
        <p className="text-[11px] text-slate-500">Practice tests made by SSB Arena. Not the official test.</p>
      </div>
      <h2 className="text-lg font-black text-white">Full mocks</h2>
      <TestList tests={CSSS_MOCKS.map(toRow)} isPro={isPro} />
      {DOMAINS.map((d) => (
        <section key={d.id} className="space-y-3">
          <h2 className="text-base font-black text-white">{d.label}</h2>
          <TestList tests={CSSS_DRILLS.filter((t) => t.sections[0].domain === d.id).map(toRow)} isPro={isPro} />
        </section>
      ))}
    </TestShell>
  );
}
