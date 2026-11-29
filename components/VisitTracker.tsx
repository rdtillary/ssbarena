'use client';

import { useEffect } from 'react';

// Sends one anonymous "visit" per browser session.
export function VisitTracker() {
  useEffect(() => {
    try {
      if (window.location.pathname.startsWith('/admin')) return;

      // Inside the installed app, also count the device (once per session).
      const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
      if (cap?.isNativePlatform?.() && !sessionStorage.getItem('ssb_app_logged')) {
        let device = localStorage.getItem('ssb_visitor_id');
        if (!device) {
          device = crypto.randomUUID();
          localStorage.setItem('ssb_visitor_id', device);
        }
        sessionStorage.setItem('ssb_app_logged', '1');
        fetch('/api/app-open', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ device_id: device }),
          keepalive: true,
        }).catch(() => {});
      }

      if (sessionStorage.getItem('ssb_visit_logged')) return;
      let id = localStorage.getItem('ssb_visitor_id');
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem('ssb_visitor_id', id);
      }
      sessionStorage.setItem('ssb_visit_logged', '1');
      fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitor_id: id, path: window.location.pathname }),
        keepalive: true,
      }).catch(() => {});
    } catch {}
  }, []);
  return null;
}
