'use client';

import { useEffect, useState } from 'react';

export type SiteStats = { students: number | null };

let cached: Promise<SiteStats> | null = null;

/** Real student count (null when hidden). One request per page load. */
export function useSiteStats(): SiteStats | null {
  const [stats, setStats] = useState<SiteStats | null>(null);
  useEffect(() => {
    cached ??= fetch('/api/site-stats', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { students: null }))
      .catch(() => ({ students: null }));
    let live = true;
    cached.then((s) => live && setStats(s));
    return () => {
      live = false;
    };
  }, []);
  return stats;
}
