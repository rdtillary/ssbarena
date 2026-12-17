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
