'use client';

import React, { useEffect, useState } from 'react';
import { Logo } from '@/components/Logo';
import { StudentCounter } from '@/components/home/StudentCounter';
import { LiveFeed } from '@/components/home/LiveFeed';
import { INVITE_STORAGE_KEY, isInviteCode, normalizeInviteCode } from '@/lib/friend-referral';
import { AuthForm } from './AuthForm';

export function SignUpScreen() {
  // Came through a friend's /join/<CODE> link: remember the code on this device and say what they get.
  const [invited, setInvited] = useState(false);
  useEffect(() => {
    try {
      const code = normalizeInviteCode(new URLSearchParams(window.location.search).get('invite'));
      if (isInviteCode(code)) localStorage.setItem(INVITE_STORAGE_KEY, code);
      setInvited(isInviteCode(localStorage.getItem(INVITE_STORAGE_KEY)));
    } catch {}
  }, []);

  return (
    <main className="ob ob-auth">
      <div className="ob-brand"><Logo /></div>
      <div className="ob-card ob-in">
        <AuthForm
          signUpNote={
            invited && (
              <p className="mt-3 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-200 text-xs font-bold text-center">
                A friend invited you. Sign up and finish any drill, and you both get 3 days of Pro free.
              </p>
            )
          }
        />
      </div>
      {/* Below the form: these load late and would push the buttons down while someone is tapping. */}
      <div className="mt-5 flex w-full flex-col items-center gap-2">
        <StudentCounter />
        <LiveFeed />
      </div>
      <a className="ob-link" href="/apply">Coaching institute? Apply here</a>
    </main>
  );
}
