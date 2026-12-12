'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { isInstituteLoginId, toLoginEmail } from '@/lib/login-id';
import { Logo } from '@/components/Logo';
import { StudentCounter } from '@/components/home/StudentCounter';
import { LiveFeed } from '@/components/home/LiveFeed';
import { isMetaInAppBrowser } from '@/lib/utm';
import { INVITE_STORAGE_KEY, isInviteCode, normalizeInviteCode } from '@/lib/friend-referral';

export function SignUpScreen() {
  const [isSignUp, setIsSignUp] = useState(true);
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  // Google blocks its sign-in inside Instagram's and Facebook's in-app browsers.
  const [inApp, setInApp] = useState(false);
  useEffect(() => setInApp(isMetaInAppBrowser()), []);
  // Came through a friend's /join/<CODE> link: remember the code on this device and say what they get.
  const [invited, setInvited] = useState(false);
  useEffect(() => {
    try {
      const code = normalizeInviteCode(new URLSearchParams(window.location.search).get('invite'));
      if (isInviteCode(code)) localStorage.setItem(INVITE_STORAGE_KEY, code);
      setInvited(isInviteCode(localStorage.getItem(INVITE_STORAGE_KEY)));
    } catch {}
  }, []);

const submit = async (e: React.FormEvent) => {
  e.preventDefault();
  const email = toLoginEmail(loginId);
  if (!email) {
    setMessage('Enter a valid mobile number or email address.');
    return;
  }
  setLoading(true);
  setMessage('');
  const supabase = createClient();
  const signIn = () => supabase.auth.signInWithPassword({ email, password });

  let error: any = null;
  let session: any = null;

  if (isSignUp) {
    const res = await supabase.auth.signUp({ email, password });
    error = res.error;
    session = res.data.session;
    // Existing account: Supabase returns an error, or a fake user with no identities.
    const existing =
      /already registered/i.test(error?.message || '') ||
      (!error && res.data.user?.identities?.length === 0);
    if (existing) {
      const r = await signIn();
      error = r.error;
      session = r.data.session;
      if (error) {
        setIsSignUp(false);
        setLoading(false);
        setMessage('This account already exists but the password is different. Use your old password, or "Continue with Google" if you signed up with Google.');
        return;
      }
    }
  } else {
    const r = await signIn();
    error = r.error;
    session = r.data.session;
  }

  setLoading(false);
  if (error) {
    setMessage(
      /invalid login credentials/i.test(error.message)
        ? 'Wrong mobile/email or password. If you signed up with Google, tap "Continue with Google".'
        : error.message
    );
  } else if (!session) {
    setMessage('Account created, but email confirmation is still on in Supabase.');
  }
};

  const google = async () => {
    await createClient().auth.signInWithOAuth({
      provider: 'google',
      // Come back to the page that asked for sign-in, such as the free PPDT from an Instagram link.
      options: { redirectTo: `${window.location.origin}${window.location.pathname}` },
    });
  };

  return (
    <main className="ob">
      <div className="mb-4 flex w-full flex-col items-center gap-2">
        <StudentCounter />
        <LiveFeed />
      </div>
      <div className="ob-card ob-in">
        <div className="ob-brand"><Logo /></div>
        <h1 className="ob-title">{isSignUp ? 'Create your account' : 'Welcome back'}</h1>
        <p className="ob-sub">
          {isSignUp ? 'Sign up to start your SSB practice.' : 'Sign in to continue your practice.'}
        </p>
        {invited && isSignUp && (
          <p className="mb-4 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-200 text-xs font-bold text-center">
            A friend invited you. Sign up and finish any drill, and you both get 3 days of Pro free.
          </p>
        )}

        <form onSubmit={submit}>
          <label className="ob-field">
            <span className="ob-label">Mobile number / Email / Institute ID</span>
            <input
              className="ob-input"
              type="text"
              required
              autoComplete="username"
              autoCapitalize="none"
              placeholder="9876543210 or you@mail.com"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
            />
          </label>
          <label className="ob-field">
            <span className="ob-label">Password</span>
            <input
              className="ob-input"
              type="password"
              required
              minLength={6}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {message && <p className="ob-error" role="alert">{message}</p>}
          <button className="ob-button" type="submit" disabled={loading}>
            {loading ? 'Please wait…' : isSignUp ? 'Sign Up' : 'Sign In'}
          </button>
        </form>

        {inApp ? (
          <p className="ob-sub" style={{ marginTop: 14 }}>
            Google sign-in does not work inside Instagram. Sign up above with your mobile number, or open
            this page in Chrome to use Google.
          </p>
        ) : (
          <>
            <div className="ob-or">OR</div>
            <button className="ob-button plain" type="button" onClick={google}>Continue with Google</button>
          </>
        )}
        <button
          className="ob-link"
          type="button"
          onClick={() => {
            setIsSignUp(!isSignUp);
            setMessage('');
          }}
        >
          {isSignUp ? 'Already have an account? Sign in' : 'New here? Create an account'}
        </button>
        <a className="ob-link" href="/apply" style={{ display: 'block', textAlign: 'center' }}>
          Coaching institute? Apply here
        </a>
      </div>
    </main>
  );
}
