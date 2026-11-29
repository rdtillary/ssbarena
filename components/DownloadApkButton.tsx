'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Download, Smartphone, X } from 'lucide-react';

export function DownloadApkButton() {
  const pathname = usePathname();
  const [showApk, setShowApk] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);

  // Offer the APK only in a browser, not inside the Android app itself.
  useEffect(() => {
    const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    setShowApk(!cap?.isNativePlatform?.());
  }, []);

  // Hidden on WAT, TAT and SRT drills so it never covers the word or the Next button.
  if (!showApk || pathname?.startsWith('/admin') || pathname?.startsWith('/wat') || pathname?.startsWith('/tat') || pathname?.startsWith('/srt')) return null;

  return (
    <>
    <button
      type="button"
      onClick={() => setIosHelp(true)}
      className="fixed z-40 right-4 bottom-[124px] lg:bottom-[76px] md:right-6 h-11 px-4 rounded-full flex items-center gap-2 bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-black border border-white/30 shadow-lg shadow-sky-500/40"
    >
      <Smartphone className="w-4 h-4" strokeWidth={2.6} />
      iOS App
    </button>
    {iosHelp && (
      <div role="dialog" aria-label="Install on iPhone" className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4">
        <div className="relative max-w-sm w-full p-5 rounded-2xl bg-slate-900 border border-slate-700 text-sm text-slate-300">
          <button type="button" onClick={() => setIosHelp(false)} aria-label="Close" className="absolute top-3 right-3 p-1 text-slate-400">
            <X className="w-5 h-5" />
          </button>
          <h2 className="text-base font-black text-white mb-3">SSB Arena on iPhone</h2>
          <ol className="list-decimal list-inside space-y-2">
            <li>Open this website in <b>Safari</b>.</li>
            <li>Tap the <b>Share</b> button.</li>
            <li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li>
          </ol>
        </div>
      </div>
    )}
    <a
      href="/downloads/ssb-arena.apk"
      download="SSB-Arena.apk"
      className="fixed z-40 right-4 bottom-[72px] lg:bottom-6 md:right-6 h-11 px-4 rounded-full flex items-center gap-2 bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-black border border-white/30 shadow-lg shadow-emerald-500/40 hover:scale-105 active:scale-95 transition"
    >
      <Download className="w-4 h-4" strokeWidth={2.6} />
      Download APK
    </a>
    </>
  );
}
