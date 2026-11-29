'use client';

import React, { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { ContactCadetModal } from '@/components/ContactCadetModal';

export function ContactCadetButton({ signedIn, onRequireAuth }: { signedIn: boolean; onRequireAuth: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full p-4 rounded-2xl bg-slate-900 border border-amber-500/40 hover:border-amber-400 flex items-center gap-3 text-left text-sm font-black text-white"
      >
        <MessageCircle className="w-5 h-5 text-amber-400" />
        <span className="flex-1">Contact Recommended Candidates</span>
      </button>

      <ContactCadetModal open={open} onClose={() => setOpen(false)} signedIn={signedIn} onRequireAuth={onRequireAuth} />
    </>
  );
}
