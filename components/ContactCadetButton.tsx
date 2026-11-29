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
        aria-label="Contact Recommended Candidates"
        title="Contact Recommended Candidates"
        className="fab-contact fixed z-40 right-4 bottom-[132px] lg:bottom-[84px] md:right-6 w-14 h-14 rounded-full flex items-center justify-center text-slate-950"
      >
        <MessageCircle className="w-6 h-6 relative" strokeWidth={2.4} />
      </button>

      <ContactCadetModal open={open} onClose={() => setOpen(false)} signedIn={signedIn} onRequireAuth={onRequireAuth} />
    </>
  );
}
