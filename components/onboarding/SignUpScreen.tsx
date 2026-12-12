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
      setMessage('Enter a valid mobile number, email address or institute ID.');
      return;
    }
    // Institute IDs are created by the coaching; they can only sign in.
    const signingUp = isSignUp && !isInstituteLoginId(loginId);
    setLoading(true);
    setMessage('');
    const supabase = createClient();
    const { data, error } = signingUp
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);

    if (error) {
      if (/already registered/i.test(error.message)) {
        setIsSignUp(false);
        setMessage('You already have an account. Enter your password to sign in.');
      } else if (/invalid login credentials/i.test(error.message)) {
        setMessage('Wrong mobile/email/ID or password.');
      } else {
        setMessage(error.message);
      }
    } else if (!data.session) {
      setMessage('Account created, but email confirmation is still on in Supabase.');
    }
    // On success AuthGate notices the new session and moves on.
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
