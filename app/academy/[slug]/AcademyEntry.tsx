'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { toLoginEmail } from '@/lib/login-id';
import { useBrand } from '@/components/institute/BrandProvider';
import { BrandMark } from '@/components/institute/BrandMark';
import type { Branding } from '@/lib/institute';

export function AcademyEntry({ brand, joinCode }: { brand: Branding; joinCode: string }) {
  const { setPageBrand } = useBrand();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [made, setMade] = useState<{ loginId: string; password: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setPageBrand(brand);
    return () => setPageBrand(null);
  }, [brand, setPageBrand]);

  const signIn = async (id: string, pass: string) => {
    const email = toLoginEmail(id);
    if (!email) return setMessage('Enter your institute ID, email or mobile number.');
    setBusy(true);
    setMessage('');
    const { error } = await createClient().auth.signInWithPassword({ email, password: pass });
    if (error) {
      setBusy(false);
      return setMessage('Wrong ID or password.');
    }
    window.location.href = '/';
  };

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const res = await fetch('/api/institute/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: joinCode, name, contact }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) return setMessage(data?.error || 'Network problem. Try again.');
    setMade(data.credentials);
  };

  const input = 'w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white outline-none focus:border-amber-500';
  const button = 'w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black disabled:opacity-50';

  return (
    <main className="max-w-sm mx-auto px-4 py-10 space-y-5">
      <div className="flex justify-center"><BrandMark brand={brand} /></div>
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3">
        {made ? (
          <>
            <h1 className="text-lg font-black text-white">Save your login</h1>
            <p className="text-xs text-slate-400">Take a screenshot now. The password is not shown again.</p>
            <p className="rounded-xl bg-slate-950 p-3 font-mono text-sm text-white">ID: {made.loginId}<br />Password: {made.password}</p>
            <button className={button} disabled={busy} onClick={() => signIn(made.loginId, made.password)}>I saved it, open my portal</button>
          </>
        ) : joinCode ? (
          <form onSubmit={join} className="space-y-3">
            <h1 className="text-lg font-black text-white">Join your batch</h1>
            <input className={input} required placeholder="Your full name" value={name} onChange={(e) => setName(e.target.value)} />
            <input className={input} placeholder="Mobile or email (optional)" value={contact} onChange={(e) => setContact(e.target.value)} />
            <button className={button} disabled={busy}>{busy ? 'Please wait…' : 'Get my ID and password'}</button>
            <a href={`/academy/${brand.slug}`} className="block text-center text-xs text-slate-400">Already have an ID? Sign in</a>
          </form>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); signIn(loginId, password); }} className="space-y-3">
            <h1 className="text-lg font-black text-white">Student sign in</h1>
            <input className={input} required autoCapitalize="none" autoComplete="username" placeholder="Institute ID, e.g. ABCD12-001" value={loginId} onChange={(e) => setLoginId(e.target.value)} />
            <input className={input} required type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button className={button} disabled={busy}>{busy ? 'Please wait…' : 'Sign In'}</button>
          </form>
        )}
        {message && <p role="alert" className="text-xs font-bold text-amber-300">{message}</p>}
      </div>
    </main>
  );
}
