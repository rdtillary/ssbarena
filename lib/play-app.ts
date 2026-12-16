'use client';

// True when the page runs inside the Google Play Store app (a Trusted Web Activity).
// The Play app opens /?source=play-app, and Chrome passes the app as the referrer.
// The flag is kept in sessionStorage: the app's tab has its own session, so normal
// Chrome tabs on the same site are not affected.
export const PLAY_APP_PACKAGE = 'com.ssbarena.android';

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

// True inside the old sideloaded APK (the "Download App" Capacitor wrapper). Besides
// window.Capacitor, which only exists when the app could add its script to the page (not on
// a page a service worker served), it checks window.androidBridge, which the app's WebView
// always provides.
export function isOldApkApp(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as { Capacitor?: { isNativePlatform?: () => boolean }; androidBridge?: unknown };
  return Boolean(w.Capacitor?.isNativePlatform?.()) || typeof w.androidBridge !== 'undefined';
}

// True in any Android WebView: the old APK, and in-app browsers such as Instagram's.
// Their user agent has "; wv)". The service worker is kept out of all of them.
export function isAndroidWebView(): boolean {
  if (typeof window === 'undefined') return false;
  return /;\s*wv\)/.test(navigator.userAgent) || isOldApkApp();
}

// True inside either installed Android app: the old sideloaded Capacitor APK or the Play app.
export function isInstalledApp(): boolean {
  return isOldApkApp() || isPlayApp();
}

// Razorpay hides UPI inside an app's WebView unless told the app can open UPI apps.
// The old APK opens upi:// links in the phone's UPI apps, so UPI is turned on there.
export function razorpayAppOptions(): { webview_intent?: boolean } {
  return isOldApkApp() ? { webview_intent: true } : {};
}
