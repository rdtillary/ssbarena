// Remembers that autopay checkout was opened but not finished, so we can ask about FamPay.
const KEY = 'ssb_autopay_try';
export const AUTOPAY_CLOSED = 'ssb:autopay-closed';

export function markAutopayTry() {
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {}
}
export function clearAutopayTry() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
export function hasAutopayTry() {
  try {
    return Boolean(localStorage.getItem(KEY));
  } catch {
    return false;
  }
}

// Set by the shareable link (?fampay=1). Stored so it survives signing in.
const LINK_KEY = 'ssb_fampay_link';

export function hasFamPayLink() {
  try {
    if (new URLSearchParams(window.location.search).get('fampay') === '1') localStorage.setItem(LINK_KEY, '1');
    return Boolean(localStorage.getItem(LINK_KEY));
  } catch {
    return false;
  }
}
export function clearFamPayLink() {
  try {
    localStorage.removeItem(LINK_KEY);
  } catch {}
}
