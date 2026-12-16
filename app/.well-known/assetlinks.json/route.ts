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

// Google Play app signing keys (Play Console > Play app signing): classical and post-quantum.
const PLAY_SIGNING_SHA256 = [
  // Certificate read from the Play-installed app on a test phone.
  'ED:8B:E8:3D:6E:A7:DB:F7:E9:4E:A1:54:D7:6C:EB:F4:78:1B:29:72:B6:3C:05:E9:A0:CB:D4:C6:F6:72:A4:7C',
  '30:C0:CB:06:B1:9A:CC:1A:29:F1:CA:E8:FD:E8:87:9C:91:0B:C1:D9:3F:6A:1A:86:FD:27:9D:67:A1:90:67:95',
  'D9:8C:76:BB:1B:0D:7E:E0:BF:D7:84:38:3A:9A:15:12:1C:B5:56:1A:12:03:28:1B:1A:FF:A2:A4:74:12:91:0C',
];

export const dynamic = 'force-dynamic';

export function GET() {
  const extra = (process.env.ANDROID_SHA256_FINGERPRINTS || '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
  const fingerprints = Array.from(new Set([UPLOAD_KEY_SHA256, ...PLAY_SIGNING_SHA256, ...extra]));

  return NextResponse.json(
    PACKAGE_NAMES.map((package_name) => ({
      relation: ['delegate_permission/common.handle_all_urls'],
      target: { namespace: 'android_app', package_name, sha256_cert_fingerprints: fingerprints },
    })),
    { headers: { 'Cache-Control': 'public, max-age=3600' } }
  );
}
