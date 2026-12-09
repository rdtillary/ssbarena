'use client';

import { useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { storedUtm } from '@/lib/utm';
import { INVITE_STORAGE_KEY, REFERRAL_CLAIMED_EVENT } from '@/lib/friend-referral';

// Links a newly signed-up account to the creator (/r/<code>) or friend (/join/<CODE>) it came through,
// and to the campaign link (Instagram bio, ManyChat DM...) it first arrived from.
export function ReferralClaim() {
  useEffect(() => {
    const supabase = createClient();
    const claimReferral = async () => {
      let stored: string | null = null;
      try {
        stored = localStorage.getItem(INVITE_STORAGE_KEY);
      } catch {}
      try {
        const res = await fetch('/api/referral/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(stored ? { inviteCode: stored } : {}),
        });
        const out = await res.json().catch(() => ({}));
        if (stored && res.ok && out.friend && out.friend !== 'error') {
          try {
            localStorage.removeItem(INVITE_STORAGE_KEY);
          } catch {}
        }
        if (out.friend === 'ok') window.dispatchEvent(new Event(REFERRAL_CLAIMED_EVENT));
      } catch {}
    };
    const claim = () => {
      claimReferral();
      try {
        const utm = storedUtm();
        if (utm && !localStorage.getItem('ssb_utm_claimed')) {
          fetch('/api/utm/claim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(utm),
          })
            .then((r) => r.ok && localStorage.setItem('ssb_utm_claimed', '1'))
            .catch(() => {});
        }
      } catch {}
    };
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user) claim();
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') claim();
    });
    return () => sub.subscription.unsubscribe();
  }, []);
  return null;
}
