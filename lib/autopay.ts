import { getRazorpay } from '@/lib/razorpay-sub';
import { readAll } from '@/lib/pro-breakdown';
import { PRO_PRICE_INR } from '@/lib/pricing';

// The one place that decides who is really on autopay. The Revenue page, the dashboard tile and the
// Telegram "autopay" keyword all use it, so they always show the same number.

const DAY = 24 * 60 * 60 * 1000;

// Razorpay is the source of truth for money. Its list is cached for a few minutes so the
// page stays quick; ?fresh=1 skips the cache.
let cache: { at: number; payments: any[] } | null = null;
export async function razorpayPayments(fresh = false) {
  if (!fresh && cache && Date.now() - cache.at < 5 * 60 * 1000) return cache.payments;
  const rz = getRazorpay();
  const out: any[] = [];
  for (let skip = 0; skip < 20000; skip += 100) {
    const page: any = await rz.payments.all({ count: 100, skip });
    const items = page?.items || [];
    out.push(...items);
    if (items.length < 100) break;
  }
  cache = { at: Date.now(), payments: out };
  return out;
}

/** Runs a few at a time, because Razorpay refuses many calls at once. Tries each one twice. */
async function inBatches<T, R>(items: T[], size: number, work: (item: T) => Promise<R>): Promise<(R | null)[]> {
  const out: (R | null)[] = new Array(items.length).fill(null);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let i = next++; i < items.length; i = next++) {
        for (let attempt = 0; attempt < 2 && out[i] === null; attempt++) {
          if (attempt) await new Promise((r) => setTimeout(r, 1000));
          out[i] = await work(items[i]).catch(() => null);
        }
      }
    })
  );
  return out;
}

export type AutopayRow = {
  subscription_id: string; email: string; status: string; state: string; checked: boolean; mandate: string | null; method: string | null; renews: boolean;
  next_charge: string | null; access_until: string | null; amount: number; paid_count: number; since: string;
};

/** Every autopay that is running or still gives Pro, with its live Razorpay status and UPI/bank mandate. */
export async function liveAutopay(subs: any[], subPays: any[], payments: any[], label: (userId: string) => string): Promise<AutopayRow[]> {
  const now = Date.now();
  const paidCount = new Map<string, number>();
  subPays.forEach((s) => paidCount.set(s.razorpay_subscription_id, (paidCount.get(s.razorpay_subscription_id) || 0) + 1));
  const running = subs.filter(
    (s) => ['active', 'authenticated', 'pending', 'halted', 'cancelling'].includes(s.status) || (s.current_end && new Date(s.current_end).getTime() > now - 2 * DAY)
  );
  // Token (mandate) used by each subscription, from its latest charge.
  const tokenBySub = new Map<string, string>();
  const rawById = new Map(payments.map((p) => [p.id, p]));
  for (const sp of [...subPays].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))) {
    const t = rawById.get(sp.razorpay_payment_id)?.token_id;
    if (t) tokenBySub.set(sp.razorpay_subscription_id, t);
  }
  const rz = getRazorpay();
  const live = await inBatches(running, 6, async (s) => {
    // Razorpay can't restart a cancelled subscription, so there is nothing to ask.
    if (s.status === 'cancelled') return { sub: null, tok: null };
    const sub: any = await rz.subscriptions.fetch(s.razorpay_subscription_id);
    if (!sub.customer_id) return { sub, tok: null };
    const tokens: any = await rz.customers.fetchTokens(sub.customer_id);
    const list: any[] = (tokens?.items || []).filter((t: any) => t.recurring);
    const want = tokenBySub.get(s.razorpay_subscription_id);
    return { sub, tok: list.find((t) => t.id === want) || list.sort((a, b) => b.created_at - a.created_at)[0] || null };
  });
  const rows = running.map((s, i): AutopayRow => {
    const sub = live[i]?.sub;
    const status: string = sub?.status || s.status;
    const next: string | null = sub?.charge_at ? new Date(sub.charge_at * 1000).toISOString() : sub?.current_end ? new Date(sub.current_end * 1000).toISOString() : s.current_end || null;
    const mandate: string | null = live[i]?.tok?.recurring_details?.status || null; // confirmed / paused / cancelled / rejected, from the bank or UPI app
    // Cancelled by the user on our Pro screen: Razorpay stops it at the end of the paid month.
    const cancelledHere = s.status === 'cancelling';
    const mandateDead = mandate === 'cancelled' || mandate === 'paused' || mandate === 'rejected';
    let state: string;
    if (status === 'cancelled' || status === 'completed' || status === 'expired') state = cancelledHere ? 'Cancelled on SSB Arena' : 'Cancelled (UPI app / bank / Razorpay)';
    else if (cancelledHere) state = 'Cancelled on SSB Arena (ends this month)';
    else if (mandate === 'cancelled') state = 'Mandate cancelled in UPI app / bank';
    else if (mandate === 'paused') state = 'Mandate paused by user';
    else if (status === 'halted') state = 'Halted (charges failed)';
    else if (status === 'pending') state = 'Charge failing, Razorpay retrying';
    else if (status === 'active' && mandate === 'confirmed') state = 'Active, mandate OK';
    else state = status === 'active' ? 'Active' : status;
    const renews = !cancelledHere && !mandateDead && ['active', 'authenticated', 'pending'].includes(status);
    return {
      subscription_id: s.razorpay_subscription_id,
      email: label(s.user_id),
      status,
      state,
      checked: live[i] !== null,
      mandate,
      method: live[i]?.tok?.method || null,
      renews,
      next_charge: renews ? next : null,
      access_until: s.current_end || null,
      amount: PRO_PRICE_INR,
      paid_count: sub?.paid_count ?? (paidCount.get(s.razorpay_subscription_id) || 0),
      since: s.created_at,
    };
  });
  return rows
    .filter((r) => r.next_charge || (r.access_until && new Date(r.access_until).getTime() > now - 2 * DAY))
    .sort((a, b) => (a.next_charge || 'z').localeCompare(b.next_charge || 'z'));
}

export function countAutopay(rows: AutopayRow[]) {
  return {
    renewing: rows.filter((r) => r.renews).length,
    failing: rows.filter((r) => r.renews && r.status === 'pending').length,
    stopped: rows.filter((r) => !r.renews).length,
    unchecked: rows.filter((r) => !r.checked).length,
  };
}

/**
 * How many subscribers autopay has charged for month 1, month 2, month 3… (a person charged 3 times
 * counts in months 1, 2 and 3). Counts every subscription ever, cancelled ones too, using the higher of
 * our own charge records and Razorpay's live paid_count. A new month shows by itself once someone reaches it.
 */
export function autopayMonths(subs: any[], subPays: any[], rows: AutopayRow[]) {
  const charges = new Map<string, number>();
  subPays.forEach((p) => charges.set(p.razorpay_subscription_id, (charges.get(p.razorpay_subscription_id) || 0) + 1));
  rows.forEach((r) => charges.set(r.subscription_id, Math.max(charges.get(r.subscription_id) || 0, r.paid_count || 0)));
  const counts = subs.map((s) => charges.get(s.razorpay_subscription_id) || 0).filter((n) => n > 0);
  const top = Math.max(2, ...counts);
  return Array.from({ length: top }, (_, i) => ({ month: i + 1, count: counts.filter((n) => n >= i + 1).length }));
}

export async function loadAutopay(admin: any): Promise<AutopayRow[]> {
  const [subs, subPays, payments] = await Promise.all([
    readAll(admin, 'subscriptions', 'user_id, razorpay_subscription_id, status, current_end, created_at'),
    readAll(admin, 'subscription_payments', 'razorpay_payment_id, razorpay_subscription_id, created_at'),
    razorpayPayments(),
  ]);
  return liveAutopay(subs, subPays, payments, (id) => id);
}
