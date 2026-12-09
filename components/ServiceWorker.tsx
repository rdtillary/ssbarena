'use client';

import { useEffect } from 'react';
import { isAndroidWebView } from '@/lib/play-app';

// Registers /sw.js so the site is an installable app (and passes Play's TWA checks).
// Never inside the old sideloaded APK (an Android WebView): there a service worker gets
// between the app and the page, so any worker left from an earlier visit is removed.
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    if (isAndroidWebView()) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .then(() => ('caches' in window ? caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))) : undefined))
        .catch(() => {});
      return;
    }
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return null;
}
