import { NextResponse } from 'next/server';

// Digital Asset Links: proves to Android that the Play Store app and this website
// belong together, so the app opens full-screen without a browser address bar.
//
// The upload key below signs the .aab you upload. Once Play App Signing is on,
// Google re-signs the app with its own key: copy the "App signing key certificate"
// SHA-256 from Play Console > Test and release > App integrity, and add it to the
// ANDROID_SHA256_FINGERPRINTS environment variable on Render (comma-separated).
// com.ssbarena.android is the Play Store app. com.ssbarena.app was the package of the old
// sideloaded APK; Play Console wanted that name's (public debug) key registered, so the Play
// app moved to a fresh package name in Dec 2026. Both are listed so either app opens full-screen.
const PACKAGE_NAMES = (process.env.ANDROID_PACKAGE_NAMES || 'com.ssbarena.android,com.ssbarena.app')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const UPLOAD_KEY_SHA256 =
  'B2:66:9F:71:CD:DF:6A:42:4F:75:63:F8:F0:1B:C9:41:66:7E:85:FB:0B:42:1C:B9:D7:AD:74:DF:62:06:A4:35';

export const dynamic = 'force-dynamic';

export function GET() {
  const extra = (process.env.ANDROID_SHA256_FINGERPRINTS || '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
  const fingerprints = Array.from(new Set([UPLOAD_KEY_SHA256, ...extra]));

  return NextResponse.json(
    PACKAGE_NAMES.map((package_name) => ({
      relation: ['delegate_permission/common.handle_all_urls'],
      target: { namespace: 'android_app', package_name, sha256_cert_fingerprints: fingerprints },
    })),
    { headers: { 'Cache-Control': 'public, max-age=3600' } }
  );
}
