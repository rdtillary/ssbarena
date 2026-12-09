'use client';

import { useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { storedUtm } from '@/lib/utm';

// Links a newly signed-up account to the creator whose /r/<code> link it came through,
// and to the campaign link (Instagram bio, ManyChat DM...) it first arrived from.
export function ReferralClaim() {
  useEffect(() => {
    const supabase = createClient();
    const claim = () => {
      fetch('/api/referral/claim', { method: 'POST' }).catch(() => {});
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
