'use client';

import { useEffect } from 'react';
import { isInstalledApp } from '@/lib/play-app';
import { captureUtm, utmQuery } from '@/lib/utm';

// Sends one anonymous "visit" per browser session, plus one for each campaign link
// (a URL with utm_ tags) opened in that session. Campaign visits keep their tags in the path.
export function VisitTracker() {
  useEffect(() => {
    try {
      if (window.location.pathname.startsWith('/admin')) return;

      // Inside the installed app, also count the device (once per session).
      if (isInstalledApp() && !sessionStorage.getItem('ssb_app_logged')) {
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

      const utm = captureUtm();
      const utmKey = utm ? `ssb_visit_utm_${utmQuery(utm)}` : '';
      if (sessionStorage.getItem('ssb_visit_logged') && (!utm || sessionStorage.getItem(utmKey))) return;
      let id = localStorage.getItem('ssb_visitor_id');
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem('ssb_visitor_id', id);
      }
      sessionStorage.setItem('ssb_visit_logged', '1');
      if (utm) sessionStorage.setItem(utmKey, '1');
      const path = utm ? `${window.location.pathname}?${utmQuery(utm)}` : window.location.pathname;
      fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitor_id: id, path }),
        keepalive: true,
      }).catch(() => {});
    } catch {}
  }, []);
  return null;
}
