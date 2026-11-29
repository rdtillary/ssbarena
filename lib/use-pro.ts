'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export function usePro() {
  const [supabase] = useState(() => createClient());
  const [state, setState] = useState({ ready: false, isPro: false });
  useEffect(() => {
    (async () => {
      let isPro = false;
      try {
        const { data: auth } = await supabase.auth.getUser();
        if (auth?.user) {
          const { data: p } = await supabase.from('profiles').select('is_pro, pro_expires_at').eq('id', auth.user.id).maybeSingle();
          isPro = Boolean(p?.is_pro && (!p.pro_expires_at || new Date(p.pro_expires_at) > new Date()));
        }
      } catch {}
      setState({ ready: true, isPro });
    })();
  }, [supabase]);
  return { supabase, ...state };
}
