'use client';

import React from 'react';
import { TestShell, TestList, card } from '@/components/TestShell';
import { OPAM_TESTS, opamCount } from '@/lib/opam';
import { usePro } from '@/lib/use-pro';

export default function OpamHome() {
  const { isPro } = usePro();
  return (
    <TestShell title="OPAM">
      <div className={`${card} space-y-2`}>
        <h1 className="text-xl font-black text-white">OPAM Personality Practice</h1>
        <p className="text-sm text-slate-300">
          Objective Personality Assessment Measure practice, covering 15 officer-like qualities. There are no right or
          wrong answers. Answer honestly: the report also checks how consistent you are.
        </p>
        <p className="text-[11px] text-slate-500">
          Practice statements made by SSB Arena. Not the official test, and not a prediction of selection.
        </p>
      </div>
      <TestList
        isPro={isPro}
        tests={OPAM_TESTS.map((t) => ({ href: `/opam/${t.id}`, title: t.title, blurb: `${opamCount(t)} statements · ${t.minutes} min`, is_free: t.is_free }))}
      />
    </TestShell>
  );
}
