'use client';

import { useBrand } from '@/components/institute/BrandProvider';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Download, X } from 'lucide-react';
import { isInstalledApp } from '@/lib/play-app';

export function DownloadAppButton() {
  const pathname = usePathname();
  const { brand } = useBrand();
  const [showApk, setShowApk] = useState(false);
  const [open, setOpen] = useState(false);

  // Offer the APK only in a browser, never inside an installed app
  // (Google Play does not allow an app to offer another APK download).
  useEffect(() => {
    setShowApk(!isInstalledApp());
  }, []);

  // Hidden on WAT, TAT and SRT drills so it never covers the word or the Next button.
  if (brand || !showApk || pathname?.startsWith('/admin') || pathname?.startsWith('/wat') || pathname?.startsWith('/tat') || pathname?.startsWith('/srt') || pathname?.startsWith('/custom') || pathname?.startsWith('/exams') || pathname?.startsWith('/shop') || pathname?.startsWith('/current-affairs')) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed z-40 right-4 bottom-[72px] lg:bottom-6 md:right-6 h-11 px-4 rounded-full flex items-center gap-2 bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-black border border-white/30 shadow-lg shadow-emerald-500/40"
      >
        <Download className="w-4 h-4" strokeWidth={2.6} />
        Download App
      </button>
      {open && (
        <div role="dialog" aria-label="Download App" className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4">
          <div className="relative max-w-sm w-full max-h-[90dvh] overflow-y-auto p-5 rounded-2xl bg-slate-900 border border-slate-700 text-sm text-slate-300 space-y-3">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="absolute top-3 right-3 p-1 text-slate-400">
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-base font-black text-white">Download App</h2>

            <section className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
              <h3 className="font-black text-emerald-400">Android</h3>
              <a
                href="/api/download-apk"
                download="SSB-Arena.apk"
                className="w-full py-3 rounded-xl flex items-center justify-center gap-2 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black"
              >
                <Download className="w-4 h-4" strokeWidth={2.6} />
                Download APK
              </a>
              <p className="text-xs text-slate-400">
                Open the downloaded file. If Android blocks it, allow installs from your browser, then tap Install.
              </p>
            </section>

            <section className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
              <h3 className="font-black text-sky-400">iOS (iPhone / iPad)</h3>
              <ol className="list-decimal list-inside space-y-2 text-xs">
                <li>Open this website in <b>Safari</b>.</li>
                <li>Tap the <b>Share</b> button (square with an upward arrow). If you do not see it, tap <b>...</b> first.</li>
                <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
                <li>Tap <b>Add</b>.</li>
                <li>Open <b>SSB Arena</b> from your home screen.</li>
              </ol>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
