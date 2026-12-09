'use client';

import { useEffect, useState } from 'react';
import { isMetaInAppBrowser } from '@/lib/utm';

// Instagram's browser can't use the mic reliably and blocks Google sign-in. Tell people how
// to open the page in Chrome for the PPDT narration.
export function InAppHint() {
  const [show, setShow] = useState(false);
  useEffect(() => setShow(isMetaInAppBrowser()), []);
  if (!show) return null;
  return (
    <p className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs text-sky-200">
      Opened from Instagram? For the voice narration, tap <b>⋮</b> at the top right and choose{' '}
      <b>Open in external browser</b>.
    </p>
  );
}
