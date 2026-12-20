// The public, indexable pages (no login). Kept free of practice data so the client
// bundle (AuthGate, Footer) stays small; the daily picks live in lib/seo.ts.

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://ssbarena.onrender.com').replace(/\/$/, '');

export const SEO_PAGES = [
  { path: '/free-ssb-practice', label: 'Free SSB practice', daily: true },
  { path: '/current-affairs', label: 'Defence current affairs today', daily: true },
  { path: '/wat-practice-today', label: 'WAT word of the day', daily: true },
  { path: '/srt-practice-today', label: 'SRT situations of the day', daily: true },
  { path: '/oir-question-of-the-day', label: 'OIR question of the day', daily: true },
  { path: '/nda-exam-2027', label: 'NDA 2027 dates and cutoffs', daily: false },
  { path: '/cds-exam-2027', label: 'CDS 2027 dates and cutoffs', daily: false },
  { path: '/attempt-calculator', label: 'Free SSB attempt calculator', daily: false },
  { path: '/ssb-centres', label: 'SSB centres list', daily: false },
] as const;

export const SEO_PATHS: string[] = SEO_PAGES.map((p) => p.path);

/** Where the facts on the info pages were last checked against official notices. */
export const FACTS_CHECKED_ON = '9 December 2026';
