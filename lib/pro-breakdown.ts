// Why each active Pro user has Pro: paid (lifetime, autopay, capsule, one-time) or free
// (no-expiry grant, admin grant with an end date, friend referral). Server only (admin).

export type ProType =
  | 'paid_lifetime'
  | 'paid_autopay'
  | 'paid_capsule'
  | 'paid_once'
  | 'paid_personal'
  | 'free_no_expiry'
  | 'free_admin'
  | 'free_referral';

export const PRO_TYPES: { type: ProType; label: string; paid: boolean }[] = [
  { type: 'paid_lifetime', label: 'Paid · Lifetime ₹999', paid: true },
  { type: 'paid_autopay', label: 'Paid · ₹99 autopay', paid: true },
  { type: 'paid_capsule', label: 'Paid · Capsule', paid: true },
  { type: 'paid_once', label: 'Paid · one-time', paid: true },
  { type: 'paid_personal', label: 'Paid you directly (UPI/cash)', paid: true },
  { type: 'free_no_expiry', label: 'Free · no expiry (given)', paid: false },
  { type: 'free_admin', label: 'Free · given by admin', paid: false },
  { type: 'free_referral', label: 'Free · friend referral', paid: false },
];
export const PRO_LABEL = Object.fromEntries(PRO_TYPES.map((t) => [t.type, t.label])) as Record<ProType, string>;
export const isPaidType = (t: ProType | null | undefined) => Boolean(t && t.startsWith('paid_'));

const DAY = 24 * 60 * 60 * 1000;

/** Reads every table in pages of 1000 (Supabase's row cap). Returns [] when the table is missing. */
export async function readAll(admin: any, table: string, columns: string, filter?: (q: any) => any) {
  const out: any[] = [];
  for (let from = 0; from < 200000; from += 1000) {
    let q = admin.from(table).select(columns);
    if (filter) q = filter(q);
    const { data, error } = await q.range(from, from + 999);
    if (error) break;
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export type ProMark = { user_id: string; paid: boolean; amount_inr: number; paid_on: string | null; note: string | null; updated_at: string };
export type ProInfo = {
  type: ProType;
  expires: string | null;
  since: string | null;
  mark: ProMark | null;
};

/**
 * What a hand-given, unmarked Pro user paid rd (rd, 14 Dec 2026): ₹99 for a month,
 * ₹149 for the longer ~40-day pass.
 */
export function defaultPersonalAmount(info: ProInfo) {
  if (info.since && info.expires) {
    const days = (new Date(info.expires).getTime() - new Date(info.since).getTime()) / DAY;
    if (days > 35) return 149;
  }
  return 99;
}

/** Map of user id -> why they have Pro, for every user whose Pro is running now. */
export async function loadProBreakdown(admin: any, now = Date.now()) {
  const profiles = await readAll(admin, 'profiles', 'id, email, is_pro, pro_expires_at, lifetime_pass_at, pro_since', (q) =>
    q.eq('is_pro', true)
  );
  const active = profiles.filter((p) => !p.pro_expires_at || new Date(p.pro_expires_at).getTime() > now);

  const [orders, subs, exams, upi, refs, marks] = await Promise.all([
    readAll(admin, 'payment_orders', 'user_id, plan, status', (q) => q.eq('status', 'paid')),
    readAll(admin, 'subscriptions', 'user_id, status, current_end'),
    readAll(admin, 'exam_purchases', 'user_id, expires_at, amount_paise'),
    readAll(admin, 'upi_payments', 'user_id, status', (q) => q.eq('status', 'approved')),
    readAll(admin, 'friend_referrals', 'referred_id, referrer_id, rewarded_at, referrer_rewarded'),
    readAll(admin, 'manual_pro_marks', 'user_id, paid, amount_inr, paid_on, note, updated_at'),
  ]);
  const markByUser = new Map<string, ProMark>(marks.map((m) => [m.user_id, m]));
  const upiPaid = new Set(upi.map((u) => u.user_id));

  const paidLifetime = new Set(orders.filter((o) => o.plan === 'lifetime').map((o) => o.user_id));
  const paidOnce = new Set([
    ...orders.filter((o) => !o.plan || (o.plan !== 'lifetime' && !String(o.plan).startsWith('exam:'))).map((o) => o.user_id),
    ...upi.map((u) => u.user_id),
  ]);
  // Same 2-day grace as lib/pro.ts: autopay keeps Pro till the charge lands.
  const autopay = new Set(
    subs
      .filter((s) => s.current_end && new Date(s.current_end).getTime() > now - 2 * DAY)
      .map((s) => s.user_id)
  );
  const capsule = new Set(
    exams.filter((e) => Number(e.amount_paise) > 0 && new Date(e.expires_at).getTime() > now).map((e) => e.user_id)
  );
  const referral = new Set<string>();
  for (const r of refs) {
    if (!r.rewarded_at) continue;
    referral.add(r.referred_id);
    if (r.referrer_rewarded) referral.add(r.referrer_id);
  }

  const byUser = new Map<string, ProInfo>();
  for (const p of active) {
    const mark = markByUser.get(p.id) || null;
    let type: ProType;
    if (!p.pro_expires_at) {
      // No-expiry passes are free unless Razorpay/UPI shows a payment or rd marked them paid.
      if (p.lifetime_pass_at || paidLifetime.has(p.id) || upiPaid.has(p.id) || mark?.paid) type = 'paid_lifetime';
      else type = 'free_no_expiry';
    } else if (autopay.has(p.id)) type = 'paid_autopay';
    else if (capsule.has(p.id)) type = 'paid_capsule';
    else if (paidOnce.has(p.id)) type = 'paid_once';
    else if (mark) type = mark.paid ? 'paid_personal' : 'free_admin';
    else if (referral.has(p.id)) type = 'free_referral';
    // rd (14 Dec 2026): Pro given by hand with an end date was paid to rd directly,
    // except a few marked free on the Revenue page.
    else type = 'paid_personal';
    byUser.set(p.id, { type, expires: p.pro_expires_at || null, since: p.pro_since || null, mark });
  }

  const counts = Object.fromEntries(PRO_TYPES.map((t) => [t.type, 0])) as Record<ProType, number>;
  byUser.forEach((v) => counts[v.type]++);
  const paid = PRO_TYPES.filter((t) => t.paid).reduce((n, t) => n + counts[t.type], 0);
  const { error: markErr } = await admin.from('manual_pro_marks').select('user_id').limit(1);
  return { byUser, counts, total: byUser.size, paid, free: byUser.size - paid, marks, marksReady: !markErr };
}
