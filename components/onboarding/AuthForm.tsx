'use client';

import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { isInstituteLoginId, toLoginEmail } from '@/lib/login-id';
import { authErrorText, gmailTypoFix, hasAccountHere, isBadNewMobile } from '@/lib/auth-form';
import { isMetaInAppBrowser } from '@/lib/utm';
import { isOldApkApp } from '@/lib/play-app';
import { APP_RETURN_MARK, SIGNIN_TTL_MS } from '@/lib/app-signin';

const SUPPORT_EMAIL = 'support@ssbarena.in';
const WAIT_KEY = 'ssb_google_wait';

/** The downloaded app sent this person to Chrome for Google in the last few minutes. Saved, because
 *  Android can close the app while Chrome is open. */
function isWaitingForGoogle(): boolean {
  try {
    return isOldApkApp() && Date.now() - Number(localStorage.getItem(WAIT_KEY)) < SIGNIN_TTL_MS;
  } catch {
    return false;
  }
}

interface Props {
  /** Shown above the form while creating an account, such as the friend-invite reward. */
  signUpNote?: React.ReactNode;
  onAuthenticated?: () => void;
}

/** Create account / Sign in, used by the sign-up screen and the sign-in pop-up. Rendered in the browser only. */
export function AuthForm({ signUpNote, onAuthenticated }: Props) {
  // Someone who has signed in on this device before wants "Sign in", not a new account.
  const [isSignUp, setIsSignUp] = useState(() => !hasAccountHere());
  // Google blocks its sign-in inside Instagram's and Facebook's in-app browsers.
  const [inApp] = useState(isMetaInAppBrowser);
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<'form' | 'google' | 'number' | null>(null);
  const [message, setMessage] = useState('');
  const [emailFix, setEmailFix] = useState<{ typed: string; fixed: string } | null>(null);
  const [showForgot, setShowForgot] = useState(false);
  const [googleWait, setGoogleWait] = useState(isWaitingForGoogle);
  const [googleNumber, setGoogleNumber] = useState('');

  const switchTo = (signUp: boolean) => {
    setIsSignUp(signUp);
    setMessage('');
    setEmailFix(null);
    setShowForgot(false);
    setGoogleWait(false);
  };

  const authenticate = async (email: string, signUp: boolean) => {
    const auth = createClient().auth;
    // Institute IDs are made by the institute, so they can only sign in.
    if (signUp && !isInstituteLoginId(loginId)) {
      const { data, error } = await auth.signUp({ email, password });
      // Existing account: Supabase returns an error, or a fake user with no identities.
      const exists = error ? /already registered/i.test(error.message) : data.user?.identities?.length === 0;
      if (!exists) {
        if (error) setMessage(authErrorText(error.message));
        else if (!data.session) setMessage('Your account is made, but we could not sign you in. Try Sign in.');
        return Boolean(data.session);
      }
    }

    const { data, error } = await auth.signInWithPassword({ email, password });
    if (!error) return Boolean(data.session);
    if (!/invalid login credentials/i.test(error.message)) {
      setMessage(authErrorText(error.message));
    } else if (signUp) {
      switchTo(false);
      setMessage('You already have an account, but this password does not match. Enter your old password.');
    } else {
      setMessage('Wrong password, or no account with this mobile number or email. Check both and try again.');
    }
    return false;
  };

  const run = async (signUp: boolean) => {
    setMessage('');
    setGoogleWait(false);
    const email = toLoginEmail(loginId);
    if (signUp && isBadNewMobile(loginId)) {
      setMessage('Enter your 10-digit mobile number.');
      return;
    }
    if (!email) {
      setMessage('Enter a valid mobile number or email address.');
      return;
    }
    // Ask once about a mistyped Gmail address: it could never sign in with Google later.
    const fixed = signUp ? gmailTypoFix(loginId) : null;
    if (fixed && emailFix?.typed !== loginId) {
      setEmailFix({ typed: loginId, fixed });
      return;
    }
    setEmailFix(null);
    setBusy('form');
    let ok = false;
    try {
      ok = await authenticate(email, signUp);
    } catch (err) {
      setMessage(authErrorText(err instanceof Error ? err.message : ''));
    }
    setBusy(null);
    if (ok) onAuthenticated?.();
  };

  /** The smaller button. Someone who already typed their details and taps "Sign in" is signed in straight away. */
  const secondButton = () => {
    const typed = Boolean(loginId.trim()) && password.length >= 6;
    switchTo(!isSignUp);
    if (isSignUp && typed) run(false);
  };

  const google = async () => {
    setMessage('');
    setBusy('google');
    // Google brings people back without ?buy=…, so home opens that checkout from here.
    const buy = new URLSearchParams(window.location.search).get('buy');
    if (buy) try { sessionStorage.setItem('ssb_buy', buy); } catch {}
    // Come back to the page that asked for sign-in, such as the free PPDT from an Instagram link.
    const { origin, pathname } = window.location;
    // The downloaded app opens Google in Chrome, so Chrome needs its own page that leads back here.
    const app = isOldApkApp();
    const v = navigator.userAgent.includes(APP_RETURN_MARK) ? 2 : 1;
    const { error } = await createClient().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: app ? `${origin}/app-signin?v=${v}&next=${encodeURIComponent(pathname)}` : `${origin}${pathname}`,
      },
    });
    if (error) {
      setMessage(authErrorText(error.message));
      setBusy(null);
    } else if (app) {
      // This page stays open behind Chrome.
      try { localStorage.setItem(WAIT_KEY, String(Date.now())); } catch {}
      setGoogleNumber('');
      setGoogleWait(true);
      setBusy(null);
    }
  };

  /** In the downloaded app: finish Google sign-in with the 6-digit number Chrome shows. */
  const finishGoogle = async () => {
    setMessage('');
    setBusy('number');
    let ok = false;
    try {
      const res = await fetch('/api/app-signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ number: googleNumber }),
      });
      if (res.status === 429) setMessage('Too many tries. Wait 5 minutes, then try again.');
      else if (!res.ok) setMessage('That number is wrong or too old. Check it, or tap Continue with Google again.');
      else {
        const { error } = await createClient().auth.exchangeCodeForSession((await res.json()).code);
        if (error) setMessage('Google sign-in did not finish. Tap Continue with Google again.');
        ok = !error;
      }
    } catch (err) {
      setMessage(authErrorText(err instanceof Error ? err.message : ''));
    }
    setBusy(null);
    if (ok) {
      try { localStorage.removeItem(WAIT_KEY); } catch {}
      onAuthenticated?.();
    }
  };

  return (
    <>
      <h1 className="ob-title small">{isSignUp ? 'Start your SSB practice' : 'Welcome back'}</h1>
      {isSignUp && signUpNote}

      {!inApp && (
        <>
          <button className="ob-button plain" type="button" onClick={google} disabled={busy !== null}>
            <GoogleMark /> {busy === 'google' ? 'Opening Google…' : 'Continue with Google'}
          </button>
          {googleWait && (
            <form className="ob-fix" onSubmit={(e) => { e.preventDefault(); finishGoogle(); }}>
              <label htmlFor="google-number">
                {navigator.userAgent.includes(APP_RETURN_MARK)
                  ? 'Choose your Gmail in Chrome and this app opens again by itself. If it does not, come back here and type the 6-digit number Chrome shows.'
                  : 'Choose your Gmail in Chrome, then come back here and type the 6-digit number it shows.'}
              </label>
              <input
                id="google-number"
                className="ob-input"
                inputMode="numeric"
                autoComplete="off"
                placeholder="123 456"
                value={googleNumber}
                onChange={(e) => setGoogleNumber(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              {message && <p className="ob-error" role="alert">{message}</p>}
              <button type="submit" disabled={busy !== null || googleNumber.length !== 6}>
                {busy === 'number' ? 'Signing in…' : 'Finish sign in'}
              </button>
            </form>
          )}
          <div className="ob-or">or use mobile / email</div>
        </>
      )}

      <form onSubmit={(e) => { e.preventDefault(); run(isSignUp); }}>
        <label className="ob-field">
          <span className="ob-label">{isSignUp ? 'Mobile number or email' : 'Mobile, email or institute ID'}</span>
          <input
            className="ob-input"
            type="text"
            required
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="9876543210 or you@gmail.com"
            value={loginId}
            onChange={(e) => setLoginId(e.target.value)}
          />
        </label>
        {emailFix && (
          <div className="ob-fix" role="alert">
            <span>Did you mean <b>{emailFix.fixed}</b>? If yours is right, press Create free account again.</span>
            <button type="button" onClick={() => { setLoginId(emailFix.fixed); setEmailFix(null); }}>Yes, fix it</button>
          </div>
        )}
        <div className="ob-field">
          <label className="ob-label" htmlFor="auth-password">{isSignUp ? 'Make a password' : 'Password'}</label>
          <div className="ob-password">
            <input
              id="auth-password"
              className="ob-input"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              autoCapitalize="none"
              placeholder={isSignUp ? 'At least 6 characters' : 'Your password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
        </div>
        {message && !googleWait && <p className="ob-error" role="alert">{message}</p>}
        <button className="ob-button" type="submit" disabled={busy !== null}>
          {busy === 'form' ? 'Please wait…' : isSignUp ? 'Create free account' : 'Sign in'}
        </button>
      </form>
      <button className="ob-second" type="button" onClick={secondButton} disabled={busy !== null}>
        {isSignUp ? 'Already have an account? Sign in' : 'New here? Create free account'}
      </button>

      {!isSignUp && (
        <>
          <button className="ob-link" type="button" aria-expanded={showForgot} onClick={() => setShowForgot(!showForgot)}>
            Forgot password?
          </button>
          {showForgot && (
            <div className="ob-help">
              <p>
                <b>Signed up with Gmail?</b>{' '}
                {inApp
                  ? 'Open this page in Chrome and tap "Continue with Google". Choose the same Gmail and your account opens, no password needed.'
                  : 'Tap "Continue with Google" above and choose the same Gmail. Your account opens, no password needed.'}
              </p>
              <p>
                <b>Signed up with a mobile number?</b> Write to{' '}
                <a href={`mailto:${SUPPORT_EMAIL}?subject=Forgot%20password`}>{SUPPORT_EMAIL}</a> with your number.
              </p>
            </div>
          )}
        </>
      )}
      {inApp && (
        <p className="ob-sub">Want to use Google? It does not work inside Instagram. Open this page in Chrome.</p>
      )}
    </>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
