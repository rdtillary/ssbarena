// Small helpers for the sign-up / sign-in form (components/onboarding/AuthForm.tsx).

const HAS_ACCOUNT_KEY = 'ssb_has_account';

/** Remember that someone has signed in on this device, so next time it opens on "Sign in". */
export function rememberAccount() {
  try {
    localStorage.setItem(HAS_ACCOUNT_KEY, '1');
  } catch {}
}

export function hasAccountHere(): boolean {
  try {
    return localStorage.getItem(HAS_ACCOUNT_KEY) === '1';
  } catch {
    return false;
  }
}

/** A new mobile login must be a 10-digit Indian number, or be typed with its country code (+977…). */
export function isBadNewMobile(input: string): boolean {
  const value = input.trim();
  if (!/^\+?[\d\s()-]+$/.test(value) || (value.startsWith('+') && !/^\+\s*91/.test(value))) return false;
  return !/^(91|0)?[6-9]\d{9}$/.test(value.replace(/\D/g, ''));
}

const REAL_LOOKALIKES = ['gmail.com', 'mail.com', 'email.com', 'ymail.com', 'gmx.com'];

/** Typing slips between two words: a wrong, missing, extra or swapped letter each count as one. */
function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** "me@gamil.con" -> "me@gmail.com"; null when the address looks fine. */
export function gmailTypoFix(input: string): string | null {
  const [name, domain, extra] = input.trim().toLowerCase().split('@');
  if (!name || !domain || extra !== undefined || REAL_LOOKALIKES.includes(domain)) return null;
  return editDistance(domain, 'gmail.com') <= 2 ? `${name}@gmail.com` : null;
}

/** Supabase's error in words a student can act on. */
export function authErrorText(message: string): string {
  if (/fetch|network|load failed/i.test(message)) return 'No internet connection. Check your network and try again.';
  if (/rate limit|too many|security purposes/i.test(message)) return 'Too many tries. Wait a minute, then try again.';
  if (/password/i.test(message) && !/credentials/i.test(message)) return 'Choose a longer password, at least 6 characters.';
  return 'Something went wrong. Please try again.';
}
