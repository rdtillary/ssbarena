'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Download } from 'lucide-react';

export function DownloadApkButton() {
  const pathname = usePathname();
  const [showApk, setShowApk] = useState(false);

  // Offer the APK only in a browser, not inside the Android app itself.
  useEffect(() => {
    const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    setShowApk(!cap?.isNativePlatform?.());
  }, []);

  // Hidden on WAT, TAT and SRT drills so it never covers the word or the Next button.
  if (!showApk || pathname?.startsWith('/admin') || pathname?.startsWith('/wat') || pathname?.startsWith('/tat') || pathname?.startsWith('/srt')) return null;

  return (
    <a
      href="/downloads/ssb-arena.apk"
      download="SSB-Arena.apk"
      className="fixed z-40 right-4 bottom-[72px] lg:bottom-6 md:right-6 h-11 px-4 rounded-full flex items-center gap-2 bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-black border border-white/30 shadow-lg shadow-emerald-500/40 hover:scale-105 active:scale-95 transition"
    >
      <Download className="w-4 h-4" strokeWidth={2.6} />
      Download APK
    </a>
  );
}
