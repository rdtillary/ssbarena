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

// Shareable links: ?pay=1 opens the pay-once plans, ?fampay=1 asks about FamPay first.
// Stored so the link survives signing in.
const LINK_KEY = 'ssb_pay_link';

export function payLink(): 'pay' | 'fampay' | null {
  try {
    const q = new URLSearchParams(window.location.search);
    if (q.get('pay') === '1') localStorage.setItem(LINK_KEY, 'pay');
    else if (q.get('fampay') === '1') localStorage.setItem(LINK_KEY, 'fampay');
    const v = localStorage.getItem(LINK_KEY);
    return v === 'pay' || v === 'fampay' ? v : null;
  } catch {
    return null;
  }
}
export function clearPayLink() {
  try {
    localStorage.removeItem(LINK_KEY);
  } catch {}
}
