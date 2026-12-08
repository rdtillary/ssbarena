'use client';

// True when the page runs inside the Google Play Store app (a Trusted Web Activity).
// The Play app opens /?source=play-app, and Chrome passes the app as the referrer.
// The flag is kept in sessionStorage: the app's tab has its own session, so normal
// Chrome tabs on the same site are not affected.
export const PLAY_APP_PACKAGE = 'com.ssbarena.app';

export function isPlayApp(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (sessionStorage.getItem('ssb_play_app') === '1') return true;
    const fromApp =
      new URLSearchParams(window.location.search).get('source') === 'play-app' ||
      document.referrer.startsWith(`android-app://${PLAY_APP_PACKAGE}`);
    if (fromApp) sessionStorage.setItem('ssb_play_app', '1');
    return fromApp;
  } catch {
    return false;
  }
}

// True inside either installed Android app: the old sideloaded Capacitor APK or the Play app.
export function isInstalledApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.()) || isPlayApp();
}
