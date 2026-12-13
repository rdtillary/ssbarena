'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, ChevronRight } from 'lucide-react';

/** Shown to signed-in users who bought the ₹19 NDA 2 2027 plan. Renders nothing otherwise. */
export function MyGuideCard({ signedIn }: { signedIn: boolean }) {
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => {
    if (!signedIn) return setHref(null);
    let live = true;
    fetch('/api/nda2-guide/mine', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setHref(d?.owned ? d.href : null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [signedIn]);
  if (!href) return null;
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-amber-100 transition hover:bg-amber-500/20"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-500 text-slate-950">
        <BookOpen className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-amber-300">Your NDA 2 2027 plan</b>
        <span className="text-sm">280-day Class 11 plan, PDF and mentor chat. Tap to open.</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0" />
    </Link>
  );
}
