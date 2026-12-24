'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { ContactCadetModal } from '@/components/ContactCadetModal';

// Floating "Ask Anything" chat button, with a red badge for unread replies.
export function ContactCadetButton({ signedIn, onRequireAuth }: { signedIn: boolean; onRequireAuth: () => void }) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  const checkUnread = useCallback(async () => {
    try {
      const res = await fetch('/api/contact/messages?count=1', { cache: 'no-store' });
      if (res.ok) setUnread((await res.json()).unread || 0);
    } catch {}
  }, []);

  useEffect(() => {
    if (!signedIn || open) return;
    checkUnread();
    // Every 2 minutes, and only while the tab is on screen: each check is a sign-in check
    // plus a database read, and a tab left open used to make 2,880 of them a day.
    const id = setInterval(() => document.visibilityState === 'visible' && checkUnread(), 120000);
    const onShow = () => document.visibilityState === 'visible' && checkUnread();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [signedIn, open, checkUnread]);

  const markRead = useCallback(() => setUnread(0), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={unread ? `Ask Anything, ${unread} unread` : 'Ask Anything'}
        title="Ask Anything"
        className="fab-contact fixed z-40 right-4 bottom-[132px] lg:bottom-[84px] md:right-6 w-14 h-14 rounded-full flex items-center justify-center text-slate-950"
      >
        <MessageCircle className="w-6 h-6 relative" strokeWidth={2.4} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1 rounded-full bg-red-600 text-white text-[11px] font-black flex items-center justify-center border-2 border-slate-950">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {unread > 0 && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed z-40 right-[76px] md:right-[84px] bottom-[140px] lg:bottom-[92px] px-3 py-1.5 rounded-full bg-slate-900 border border-amber-500/60 text-xs font-bold text-white shadow-lg"
        >
          New reply in Ask Anything
        </button>
      )}

      <ContactCadetModal
        open={open}
        onClose={() => setOpen(false)}
        signedIn={signedIn}
        onRequireAuth={onRequireAuth}
        onRead={markRead}
      />
    </>
  );
}
