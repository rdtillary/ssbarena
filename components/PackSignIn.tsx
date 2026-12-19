'use client';

import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AuthModal } from '@/components/AuthModal';

/** After paying without an account: sign in or sign up, and the pack unlocks on that account. */
export function PackSignIn({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border border-amber-500/40 bg-slate-900 p-5 text-center space-y-3">
      <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
      <h2 className="text-lg font-black text-white">Payment done. One last step.</h2>
      <p className="text-sm text-slate-400">
        Sign in or create your free SSB Arena account to open all 30 days. The pack stays saved in your account, on any phone or laptop.
      </p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-xl bg-amber-500 px-5 py-3 text-sm font-black text-slate-950 hover:bg-amber-400"
      >
        Sign in to open my pack
      </button>
      <AuthModal open={open} onClose={() => setOpen(false)} onAuthenticated={() => { setOpen(false); onDone(); }} />
    </div>
  );
}
