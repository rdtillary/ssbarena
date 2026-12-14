'use client';

// First-touch campaign tracking for links we share (Instagram bio, ManyChat DMs, reels).
// A link like /start?utm_source=instagram&utm_medium=dm&utm_campaign=ppdt is remembered
// in this browser for 30 days, sent with the visit, and linked to the account at sign-up.

export type Utm = { source: string; medium: string; campaign: string; content: string; at: number };

const KEY = 'ssb_utm';
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const clean = (v: string | null) => (v || '').toLowerCase().replace(/[^\w.@+-]/g, '_').slice(0, 60);

/** UTM tags in the current URL, or null when there are none. */
export function utmFromUrl(): Utm | null {
  if (typeof window === 'undefined') return null;
  const p = new URLSearchParams(window.location.search);
  const u = {
    source: clean(p.get('utm_source')),
    medium: clean(p.get('utm_medium')),
    campaign: clean(p.get('utm_campaign')),
    content: clean(p.get('utm_content')),
    at: Date.now(),
  };
  return u.source || u.campaign ? u : null;
}

/** The first campaign this browser arrived from in the last 30 days. */
export function storedUtm(): Utm | null {
  try {
    const u = JSON.parse(localStorage.getItem(KEY) || 'null') as Utm | null;
    return u && Date.now() - u.at < TTL_MS ? u : null;
  } catch {
    return null;
  }
}

/** Saves the URL's tags if this browser has no campaign yet. Returns the URL's tags. */
export function captureUtm(): Utm | null {
  const u = utmFromUrl();
  try {
    if (u && !storedUtm()) localStorage.setItem(KEY, JSON.stringify(u));
  } catch {}
  return u;
}

/** Query string to log with a visit, such as "utm_source=instagram&utm_campaign=ppdt". */
export function utmQuery(u: Utm): string {
  const q = new URLSearchParams();
  if (u.source) q.set('utm_source', u.source);
  if (u.medium) q.set('utm_medium', u.medium);
  if (u.campaign) q.set('utm_campaign', u.campaign);
  if (u.content) q.set('utm_content', u.content);
  return q.toString();
}

/** True inside Instagram's or Facebook's in-app browser, where Google sign-in is blocked. */
export function isMetaInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Instagram|FBAN|FBAV|FB_IAB/i.test(navigator.userAgent);
}

/** Campaign tags to put in Razorpay checkout notes, so the admin Revenue page can tell which link paid. */
export function utmNotes(): Record<string, string> {
  const u = storedUtm() || utmFromUrl();
  if (!u) return {};
  const n: Record<string, string> = {};
  if (u.source) n.utm_source = u.source;
  if (u.medium) n.utm_medium = u.medium;
  if (u.campaign) n.utm_campaign = u.campaign;
  return n;
}
