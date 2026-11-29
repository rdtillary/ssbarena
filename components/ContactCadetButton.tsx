'use client';

import React, { useState } from 'react';
import { Lock, MessageCircle } from 'lucide-react';
import { ContactCadetModal } from '@/components/ContactCadetModal';

export function ContactCadetButton({ isPro, onUpgrade }: { isPro: boolean; onUpgrade: () => void }) {
  const [open, setOpen] = useState(false);
  const [locked, setLocked] = useState(false);

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => (isPro ? setOpen(true) : setLocked(true))}
        className="w-full p-4 rounded-2xl bg-slate-900 border border-amber-500/40 hover:border-amber-400 flex items-center gap-3 text-left text-sm font-black text-white"
      >
        <MessageCircle className="w-5 h-5 text-amber-400" />
        <span className="flex-1">Contact Recommended Candidates</span>
        {!isPro && <Lock className="w-4 h-4 text-amber-400" />}
      </button>

      {locked && !isPro && (
        <div role="alert" className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3">
          <p className="text-xs font-bold text-amber-300">Contact Recommended Candidates is locked. It is only for Pro users.</p>
          <button type="button" onClick={onUpgrade} className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-black">
            Go Pro
          </button>
        </div>
      )}

      {/* Only Pro users can open this, and they are always signed in. */}
      <ContactCadetModal open={open} onClose={() => setOpen(false)} signedIn onRequireAuth={() => {}} />
    </div>
  );
}
