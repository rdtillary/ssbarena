'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { brandVars } from '@/lib/theme';
import { expiredMessage, type Branding } from '@/lib/institute';

export interface Material { id: string; title: string; description: string | null; url: string | null; date: string }
export interface Membership {
  institute: Branding | null;
  active?: boolean;
  batchName?: string;
  endDate?: string;
  materials?: Material[];
}

const CACHE = 'ssb_brand';

const Ctx = createContext<{
  ready: boolean;
  membership: Membership;
  brand: Branding | null;
  brandName: string;
  /** Brand of the academy page being viewed, before sign-in. */
  setPageBrand: (b: Branding | null) => void;
}>({ ready: false, membership: { institute: null }, brand: null, brandName: 'SSB Arena', setPageBrand: () => {} });

export const useBrand = () => useContext(Ctx);

export function BrandProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [membership, setMembership] = useState<Membership>({ institute: null });
  const [ready, setReady] = useState(false);
  const [pageBrand, setPage] = useState<Branding | null>(null);
  const setPageBrand = useCallback((b: Branding | null) => setPage(b), []);

  useEffect(() => {
    // Show the last known brand straight away, then confirm it with the server.
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE) || 'null');
      if (cached) setMembership({ institute: cached });
    } catch {}

    const load = async () => {
      try {
        const res = await fetch('/api/institute/me', { cache: 'no-store' });
        if (!res.ok) return;
        const data: Membership = await res.json();
        setMembership(data);
        try {
          if (data.institute) localStorage.setItem(CACHE, JSON.stringify(data.institute));
          else localStorage.removeItem(CACHE);
        } catch {}
      } catch {
      } finally {
        setReady(true);
      }
    };

    const { data } = createClient().auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED') return;
      if (session?.user) load();
      else {
        setMembership({ institute: null });
        setReady(true);
        try { localStorage.removeItem(CACHE); } catch {}
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const brand = pageBrand || membership.institute;

  useEffect(() => {
    if (!brand) return;
    const vars = brandVars(brand.primary, brand.secondary);
    const root = document.documentElement;
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
    return () => Object.keys(vars).forEach((k) => root.style.removeProperty(k));
  }, [brand]);

  // Swap the site name in the tab title.
  useEffect(() => {
    if (!brand) return;
    const apply = () => {
      if (document.title.includes('SSB Arena')) document.title = document.title.replace(/SSB Arena/g, brand.name);
    };
    apply();
    const watcher = new MutationObserver(apply);
    watcher.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watcher.disconnect();
  }, [brand, pathname]);

  const expired = membership.institute && membership.active === false && !pathname.startsWith('/admin');

  return (
    <Ctx.Provider value={{ ready, membership, brand, brandName: brand?.name || 'SSB Arena', setPageBrand }}>
      {expired && (
        <p role="alert" className="px-4 py-2.5 text-center text-xs font-bold bg-amber-500/15 text-amber-300 border-b border-amber-500/40">
          {expiredMessage(membership.institute!.name)}
        </p>
      )}
      {children}
    </Ctx.Provider>
  );
}
