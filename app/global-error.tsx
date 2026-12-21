'use client';

import { useEffect } from 'react';
import { reportClientError } from '@/components/ErrorReporter';

// Shown only if the whole app crashes while rendering. Reports the crash and offers a reload.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportClientError(`Page crash: ${error?.message || 'unknown'}${error?.digest ? ` [${error.digest}]` : ''}`);
  }, [error]);
  return (
    <html lang="en">
      <body style={{ background: '#090D16', color: '#e2e8f0', fontFamily: 'system-ui, sans-serif', padding: 32, textAlign: 'center' }}>
        <h2 style={{ fontSize: 20, marginBottom: 12 }}>Something went wrong</h2>
        <p style={{ opacity: 0.8, marginBottom: 20 }}>Please reload the page. Your saved work is safe.</p>
        <button onClick={() => (typeof window !== 'undefined' ? window.location.reload() : reset())} style={{ background: '#f59e0b', color: '#000', border: 0, borderRadius: 8, padding: '10px 18px', fontWeight: 600 }}>
          Reload
        </button>
      </body>
    </html>
  );
}
