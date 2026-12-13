'use client';

import { useEffect, useState } from 'react';

export type SiteStats = { students: number | null; pro: number | null };

let cached: Promise<SiteStats> | null = null;

/** Real student and Pro counts (null when hidden). One request per page load. */
export function useSiteStats(): SiteStats | null {
  const [stats, setStats] = useState<SiteStats | null>(null);
  useEffect(() => {
    cached ??= fetch('/api/site-stats', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { students: null, pro: null }))
      .catch(() => ({ students: null, pro: null }));
    let live = true;
    cached.then((s) => live && setStats(s));
    return () => {
      live = false;
    };
  }, []);
  return stats;
}
