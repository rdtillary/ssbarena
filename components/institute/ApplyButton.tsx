import Link from 'next/link';
import { GraduationCap } from 'lucide-react';

export function ApplyButton() {
  return (
    <Link
      href="/apply"
      className="flex flex-col items-center gap-1 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-5 text-center hover:bg-amber-500/15"
    >
      <span className="flex items-center gap-2 text-base font-black text-amber-400">
        <GraduationCap className="w-5 h-5" /> Coaching institute? Apply here
      </span>
      <span className="text-xs text-slate-400">Your own branded portal for your students. ₹99 per student per batch.</span>
    </Link>
  );
}
