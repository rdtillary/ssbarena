'use client';

import { useEffect } from 'react';

// Sends uncaught browser errors to /api/ops/client-error (counted in the daily health report).
const IGNORE = /ResizeObserver|Script error|extension:\/\/|Non-Error promise rejection|AbortError|Load failed|NetworkError|Failed to fetch/i;

export function reportClientError(message: string) {
  try {
    if (!message || IGNORE.test(message)) return;
    const w = window as any;
    w.__errSent = w.__errSent || new Set<string>();
    if (w.__errSent.has(message) || w.__errSent.size >= 5) return;
    w.__errSent.add(message);
    const body = JSON.stringify({ message: message.slice(0, 400), page: location.pathname });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/ops/client-error', new Blob([body], { type: 'application/json' }));
    else fetch('/api/ops/client-error', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true });
  } catch {}
}

export function ErrorReporter() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      if (e.filename && !e.filename.startsWith(location.origin)) return;
      reportClientError(`${e.message}${e.filename ? ` (${e.filename.replace(location.origin, '')}:${e.lineno})` : ''}`);
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      const r: any = e.reason;
      reportClientError(`Unhandled: ${r?.message || String(r)}`);
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);
  return null;
}
