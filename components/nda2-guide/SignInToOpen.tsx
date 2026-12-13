'use client';

import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AuthModal } from '@/components/AuthModal';

/** After paying: the buyer signs in, and the plan is saved to their account and opens. */
export function SignInToOpen({ paymentId }: { paymentId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <main className="px-4 py-14">
      <div className="mx-auto max-w-md rounded-3xl border border-amber-500/40 bg-slate-900 p-6 text-center text-slate-200">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
        <h1 className="mt-3 text-2xl font-black text-white">Payment done. One last step.</h1>
        <p className="mt-2 text-sm text-slate-400">
          Sign in or create your free SSB Arena account to get your NDA 2 2027 plan. It stays saved in your account, so you can open it on any phone or laptop.
        </p>
        <button
          onClick={() => setOpen(true)}
          className="mt-5 w-full rounded-2xl bg-amber-500 px-6 py-4 text-lg font-black text-slate-950 hover:bg-amber-400"
        >
          Sign in to get my plan
        </button>
        <p className="mt-3 text-xs text-slate-500">Payment ID {paymentId}. Keep it until you have signed in.</p>
      </div>
      <AuthModal open={open} onClose={() => setOpen(false)} onAuthenticated={() => window.location.reload()} />
    </main>
  );
}
