// Google sign-in for the downloaded Android app (mobile/). Google refuses to sign people in inside
// an app's own web view, so the app opens Chrome for it. Chrome then lands on /app-signin, which
// sends Google's one-time code back to the app: by itself in new builds, and in builds from before
// Dec 2026 through a 6-digit number the person types. The code is useless outside the app that
// started the sign-in, because only that app holds the matching secret (PKCE).

/** Added to the browser name by builds that Chrome can send people back to (mobile/capacitor.config.json). */
export const APP_RETURN_MARK = 'SSBArenaApp/2';

/** The address registered in the app by .github/workflows/build-apk.yml. */
export const APP_LINK = 'com.ssbarena.app://signin';

/** Google codes stop working after 5 minutes. */
export const SIGNIN_TTL_MS = 5 * 60 * 1000;

export const AUTH_CODE = /^[A-Za-z0-9-]{20,100}$/;

/** A page of this site to come back to. Anything else becomes home. */
export function safeNext(next: string | null): string {
  return next && /^\/(?!\/)[A-Za-z0-9/_-]*$/.test(next) ? next : '/';
}
