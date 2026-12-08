'use client';

import { useEffect } from 'react';

// Registers /sw.js so the site is an installable app (and passes Play's TWA checks).
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return null;
}
