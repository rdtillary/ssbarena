'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

// Public page Google Play links to for account deletion. Works in the app and on the web.
export default function DeleteAccountPage() {
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => setEmail(data?.user?.email ?? null))
      .catch(() => setEmail(null));
  }, []);

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: typed.trim() }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'Could not delete your account.');
      await createClient().auth.signOut().catch(() => {});
      setDone(true);
    } catch (e: any) {
      setError(e.message || 'Could not delete your account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="max-w-xl mx-auto px-4 py-12 space-y-4 text-sm text-slate-300">
      <h1 className="text-2xl font-black text-white">Delete your SSB Arena account</h1>
      <p>
        Deleting your account permanently removes your login, profile, practice results, PPDT and
        lecturette voice recordings and transcripts, OLQ reports, messages, referrals and payment
        records held by SSB Arena. Any active Pro autopay is cancelled so you are not charged again.
        This cannot be undone.
      </p>
      <p className="text-slate-400">
        Payment records that the law requires us to keep (for example, tax invoices held by our
        payment processor Razorpay) are kept only for as long as the law requires.
      </p>

      {done ? (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-bold">
          Your account and data have been deleted.
        </div>
      ) : email === undefined ? (
        <p className="text-slate-400">Checking your sign-in...</p>
      ) : email === null ? (
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
          <p>Sign in to the account you want to delete, then come back to this page.</p>
          <Link href="/" className="inline-block px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-black">
            Sign in
          </Link>
          <p className="text-slate-400">
            Can&apos;t sign in? Use the <Link href="/contact" className="text-amber-400 underline">contact page</Link> to
            ask us to delete your account. We do this within 7 days.
          </p>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-slate-900 border border-red-500/30 space-y-3">
          <p>
            Signed in as <span className="font-bold text-white">{email}</span>. Type{' '}
            <span className="font-black text-red-400">DELETE</span> to confirm.
          </p>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="DELETE"
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
          />
          {error && <p className="text-red-400 text-xs">{error}</p>}
          <button
            type="button"
            disabled={busy || typed.trim() !== 'DELETE'}
            onClick={remove}
            className="px-4 py-2 rounded-lg bg-red-600 disabled:opacity-40 text-white text-xs font-black"
          >
            {busy ? 'Deleting...' : 'Permanently delete my account'}
          </button>
        </div>
      )}
    </main>
  );
}
