/**
 * Sign-up accepts a mobile number or an email.
 * Supabase signs in with email + password, so a mobile number is stored as a
 * private login ID like 9876543210@phone.ssbarena.onrender.com (no SMS needed).
 */
export const PHONE_DOMAIN = 'phone.ssbarena.onrender.com';

/** Login IDs given to coaching students, e.g. VEER42-001. */
export const ID_DOMAIN = 'id.ssbarena.onrender.com';
export const isInstituteLoginId = (value: string) => /^[a-z]{2,4}\d{2}-\d{3,4}$/i.test(value.trim());

export function toLoginEmail(input: string): string | null {
  const value = input.trim().toLowerCase();
  if (isInstituteLoginId(value)) return `${value}@${ID_DOMAIN}`;
  if (value.includes('@')) {
    if (value.endsWith(`@${PHONE_DOMAIN}`) || value.endsWith(`@${ID_DOMAIN}`)) return null;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value : null;
  }
  if (!/^\+?[\d\s()-]+$/.test(value)) return null;
  let digits = value.replace(/\D/g, '');
  // Treat +91 98765 43210, 098765 43210 and 9876543210 as the same number.
  if (/^91[6-9]\d{9}$/.test(digits)) digits = digits.slice(2);
  else if (/^0[6-9]\d{9}$/.test(digits)) digits = digits.slice(1);
  return digits.length >= 9 && digits.length <= 15 ? `${digits}@${PHONE_DOMAIN}` : null;
}

export const isPhoneLogin = (email?: string | null) => Boolean(email?.endsWith(`@${PHONE_DOMAIN}`));

export const isIdLogin = (email?: string | null) => Boolean(email?.endsWith(`@${ID_DOMAIN}`));
