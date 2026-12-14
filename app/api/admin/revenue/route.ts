import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { verifyAdmin } from '@/lib/admin-auth';
import { getRazorpay } from '@/lib/razorpay-sub';
import { getSeries } from '@/lib/exams';
import { NDA2_GUIDE_PRICE_INR, NDA2_GUIDE_PRODUCT } from '@/lib/nda2-guide';
import { PRO_PRICE_INR } from '@/lib/pricing';
import { loadProBreakdown, readAll, PRO_TYPES, PRO_LABEL, defaultPersonalAmount } from '@/lib/pro-breakdown';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DAY = 24 * 60 * 60 * 1000;
const istDay = (t: number) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

// Razorpay is the source of truth for money. Its list is cached for a few minutes so the
// page stays quick; ?fresh=1 skips the cache.
let cache: { at: number; payments: any[] } | null = null;
async function razorpayPayments(fresh: boolean) {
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

type Pay = {
  id: string;
  at: number;
  amount: number; // rupees, after refunds
  fee: number;
  product: string;
  user_id: string | null;
  email: string;
  source: string;
  medium: string;
  campaign: string;
};

export async function GET(req: Request) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  const admin = createAdminSupabase();
  const now = Date.now();
  const fresh = new URL(req.url).searchParams.has('fresh');

  const [orders, subPays, subs, guides, batches, sources, pro] = await Promise.all([
    readAll(admin, 'payment_orders', 'user_id, razorpay_order_id, razorpay_payment_id, plan, amount_paise, status, created_at'),
    readAll(admin, 'subscription_payments', 'razorpay_payment_id, razorpay_subscription_id, user_id, created_at'),
    readAll(admin, 'subscriptions', 'user_id, razorpay_subscription_id, status, current_end, created_at'),
    readAll(admin, 'guide_students', 'payment_id, user_id, email, created_at'),
    readAll(admin, 'institute_payments', 'payment_id, amount, created_at'),
    readAll(admin, 'signup_sources', 'user_id, utm_source, utm_medium, utm_campaign'),
    loadProBreakdown(admin, now),
  ]);
  const orderById = new Map(orders.map((o) => [o.razorpay_order_id, o]));
  const subPayById = new Map(subPays.map((s) => [s.razorpay_payment_id, s]));
  const subById = new Map(subs.map((s) => [s.razorpay_subscription_id, s]));
  const guideById = new Map(guides.map((g) => [g.payment_id, g]));
  const batchPayIds = new Set(batches.map((b) => b.payment_id));
  const sourceByUser = new Map(sources.map((s) => [s.user_id, s]));

  const productOf = (plan: string | null) => {
    if (plan === 'lifetime') return 'Lifetime ₹999';
    if (plan?.startsWith('exam:')) return `Capsule · ${getSeries(plan.slice(5))?.short || plan.slice(5)}`;
    return 'Pro (one-time)';
  };

  // ---- every payment, from Razorpay (falls back to our own tables if Razorpay can't be reached) ----
  let razorpayError = '';
  let raw: any[] = [];
  try {
    raw = await razorpayPayments(fresh);
  } catch (e: any) {
    razorpayError = e?.error?.description || e?.message || 'Razorpay could not be reached';
  }

  const pays: Pay[] = [];
  if (!razorpayError) {
    for (const p of raw) {
      if (p.status !== 'captured' && p.status !== 'refunded') continue;
      const notes = (p.notes && !Array.isArray(p.notes) ? p.notes : {}) as Record<string, string>;
      const order = p.order_id ? orderById.get(p.order_id) : null;
      const subPay = subPayById.get(p.id);
      const guide = guideById.get(p.id);
      let product = 'Other';
      let userId: string | null = null;
      if (notes.product === NDA2_GUIDE_PRODUCT || guide || (!order && !subPay && !p.invoice_id && p.amount === NDA2_GUIDE_PRICE_INR * 100)) {
        product = 'NDA 2 guide ₹19';
        userId = guide?.user_id || null;
      } else if (order) {
        product = productOf(order.plan);
        userId = order.user_id;
      } else if (subPay || p.invoice_id) {
        product = `SSB Pack ₹${PRO_PRICE_INR} autopay`;
        userId = subPay?.user_id || notes.user_id || null;
      } else if (batchPayIds.has(p.id) || notes.batch_id) {
        product = 'Coaching batch';
      }
      const src = userId ? sourceByUser.get(userId) : null;
      pays.push({
        id: p.id,
        at: p.created_at * 1000,
        amount: (p.amount - (p.amount_refunded || 0)) / 100,
        fee: (p.fee || 0) / 100,
        product,
        user_id: userId,
        email: p.email || guide?.email || '',
        source: notes.utm_source || src?.utm_source || '',
        medium: notes.utm_medium || src?.utm_medium || '',
        campaign: notes.utm_campaign || src?.utm_campaign || '',
      });
    }
  } else {
    // Our own records. Amounts for autopay and the guide are the list prices.
    for (const o of orders) {
      if (o.status !== 'paid') continue;
      const src = sourceByUser.get(o.user_id);
      pays.push({ id: o.razorpay_payment_id || o.razorpay_order_id, at: new Date(o.created_at).getTime(), amount: o.amount_paise / 100, fee: 0, product: productOf(o.plan), user_id: o.user_id, email: '', source: src?.utm_source || '', medium: src?.utm_medium || '', campaign: src?.utm_campaign || '' });
    }
    for (const s of subPays) {
      const src = sourceByUser.get(s.user_id);
      pays.push({ id: s.razorpay_payment_id, at: new Date(s.created_at).getTime(), amount: PRO_PRICE_INR, fee: 0, product: `SSB Pack ₹${PRO_PRICE_INR} autopay`, user_id: s.user_id, email: '', source: src?.utm_source || '', medium: src?.utm_medium || '', campaign: src?.utm_campaign || '' });
    }
    for (const g of guides) {
      if (!String(g.payment_id).startsWith('pay_')) continue; // gift links are free
      const src = g.user_id ? sourceByUser.get(g.user_id) : null;
      pays.push({ id: g.payment_id, at: new Date(g.created_at).getTime(), amount: NDA2_GUIDE_PRICE_INR, fee: 0, product: 'NDA 2 guide ₹19', user_id: g.user_id, email: g.email || '', source: src?.utm_source || '', medium: src?.utm_medium || '', campaign: src?.utm_campaign || '' });
    }
  }
  // Money paid to rd directly (marked on this page) and old approved UPI requests: never in Razorpay.
  const upiRows = await readAll(admin, 'upi_payments', 'user_id, utr, amount_inr, status, created_at, reviewed_at', (q) => q.eq('status', 'approved'));
  const extra = [
    ...pro.marks.filter((m: any) => m.paid && Number(m.amount_inr) > 0).map((m: any) => ({
      id: `manual_${m.user_id.slice(0, 8)}`, user_id: m.user_id, amount: Number(m.amount_inr),
      at: new Date(m.paid_on ? `${m.paid_on}T12:00:00+05:30` : m.updated_at).getTime(), product: pro.byUser.get(m.user_id)?.type === 'paid_lifetime' ? 'Lifetime ₹999 (paid you directly)' : 'Paid you directly (UPI/cash)',
    })),
    // Hand-given Pro not marked yet: rd says each paid ₹99 (₹149 for the ~40-day pass).
    ...Array.from(pro.byUser.entries())
      .filter(([, info]) => info.type === 'paid_personal' && !info.mark)
      .map(([uid, info]) => ({
        id: `manual_${uid.slice(0, 8)}`, user_id: uid, amount: defaultPersonalAmount(info),
        at: new Date(info.since || Date.now()).getTime(), product: 'Paid you directly (UPI/cash)',
      })),
    ...upiRows.map((u: any) => ({
      id: `upi_${u.utr}`, user_id: u.user_id, amount: Number(u.amount_inr) || 0,
      at: new Date(u.reviewed_at || u.created_at).getTime(), product: 'UPI (approved on site)',
    })),
  ];
  const extraEmails = new Map<string, string>();
  const extraIds = Array.from(new Set(extra.map((e) => e.user_id)));
  for (let i = 0; i < extraIds.length; i += 500) {
    const { data } = await admin.from('profiles').select('id, email').in('id', extraIds.slice(i, i + 500));
    (data || []).forEach((p: any) => extraEmails.set(p.id, p.email || ''));
  }
  for (const e of extra) {
    const src = sourceByUser.get(e.user_id);
    pays.push({ ...e, fee: 0, email: extraEmails.get(e.user_id) || '', source: src?.utm_source || '', medium: src?.utm_medium || '', campaign: src?.utm_campaign || '' });
  }
  pays.sort((a, b) => b.at - a.at);

  // ---- totals ----
  const sum = (list: Pay[]) => Math.round(list.reduce((n, p) => n + p.amount, 0) * 100) / 100;
  const todayKey = istDay(now);
  const monthKey = todayKey.slice(0, 7);
  const totals = {
    gross: sum(pays),
    fees: Math.round(pays.reduce((n, p) => n + p.fee, 0) * 100) / 100,
    net: 0,
    payments: pays.length,
    today: sum(pays.filter((p) => istDay(p.at) === todayKey)),
    thisMonth: sum(pays.filter((p) => istDay(p.at).startsWith(monthKey))),
    last30: sum(pays.filter((p) => p.at > now - 30 * DAY)),
    refunded: Math.round(raw.reduce((n, p) => n + (p.status === 'captured' || p.status === 'refunded' ? p.amount_refunded || 0 : 0), 0)) / 100,
  };
  totals.net = Math.round((totals.gross - totals.fees) * 100) / 100;

  const group = (key: (p: Pay) => string) => {
    const m = new Map<string, { key: string; count: number; amount: number }>();
    for (const p of pays) {
      const k = key(p);
      const r = m.get(k) || { key: k, count: 0, amount: 0 };
      r.count++;
      r.amount = Math.round((r.amount + p.amount) * 100) / 100;
      m.set(k, r);
    }
    return Array.from(m.values());
  };
  const byProduct = group((p) => p.product).sort((a, b) => b.amount - a.amount);
  const byMonth = group((p) => istDay(p.at).slice(0, 7)).sort((a, b) => b.key.localeCompare(a.key));
  const byCampaign = group((p) =>
    p.source || p.campaign ? `${p.source || '-'}${p.medium ? ` / ${p.medium}` : ''} · ${p.campaign || '-'}` : 'Not tracked (direct / before tracking)'
  ).sort((a, b) => b.amount - a.amount);

  // ---- next autopay charges (live from Razorpay when possible) ----
  const emailById = new Map<string, string>();
  const ids = Array.from(new Set(subs.map((s) => s.user_id)));
  for (let i = 0; i < ids.length; i += 500) {
    const { data } = await admin.from('profiles').select('id, email, full_name').in('id', ids.slice(i, i + 500));
    (data || []).forEach((p: any) => emailById.set(p.id, p.email || p.full_name || p.id));
  }
  const paidCount = new Map<string, number>();
  subPays.forEach((s) => paidCount.set(s.razorpay_subscription_id, (paidCount.get(s.razorpay_subscription_id) || 0) + 1));
  const running = subs.filter(
    (s) => ['active', 'authenticated', 'pending', 'halted', 'cancelling'].includes(s.status) || (s.current_end && new Date(s.current_end).getTime() > now - 2 * DAY)
  );
  // Token (mandate) used by each subscription, from its latest charge.
  const tokenBySub = new Map<string, string>();
  const rawById = new Map(raw.map((p) => [p.id, p]));
  for (const sp of [...subPays].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))) {
    const t = rawById.get(sp.razorpay_payment_id)?.token_id;
    if (t) tokenBySub.set(sp.razorpay_subscription_id, t);
  }
  const renewals = await Promise.all(
    running.slice(0, 100).map(async (s) => {
      let status = s.status;
      let next: string | null = s.current_end || null;
      let paid = paidCount.get(s.razorpay_subscription_id) || 0;
      let checked = false;
      let mandate: string | null = null; // confirmed / paused / cancelled / rejected, from the bank or UPI app
      let method: string | null = null;
      const rz = getRazorpay();
      try {
        const live: any = await rz.subscriptions.fetch(s.razorpay_subscription_id);
        checked = true;
        status = live.status;
        next = live.charge_at ? new Date(live.charge_at * 1000).toISOString() : live.current_end ? new Date(live.current_end * 1000).toISOString() : next;
        paid = live.paid_count ?? paid;
        if (live.customer_id) {
          const tokens: any = await rz.customers.fetchTokens(live.customer_id);
          const list: any[] = (tokens?.items || []).filter((t: any) => t.recurring);
          const want = tokenBySub.get(s.razorpay_subscription_id);
          const tok = list.find((t) => t.id === want) || list.sort((a, b) => b.created_at - a.created_at)[0];
          if (tok) {
            mandate = tok.recurring_details?.status || null;
            method = tok.method || null;
          }
        }
      } catch {}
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
        email: emailById.get(s.user_id) || s.user_id,
        status,
        state,
        checked,
        mandate,
        method,
        renews,
        next_charge: renews ? next : null,
        access_until: s.current_end || null,
        amount: PRO_PRICE_INR,
        paid_count: paid,
        since: s.created_at,
      };
    })
  );
  const keep = renewals.filter((r) => r.next_charge || (r.access_until && new Date(r.access_until).getTime() > now - 2 * DAY));
  keep.sort((a, b) => (a.next_charge || 'z').localeCompare(b.next_charge || 'z'));
  const expectedNext30 = keep.filter((r) => r.next_charge && new Date(r.next_charge).getTime() < now + 30 * DAY).length * PRO_PRICE_INR;

  // ---- Pro users who are not on autopay, with their end dates ----
  const proIds = Array.from(pro.byUser.keys());
  const proEmails = new Map<string, string>();
  for (let i = 0; i < proIds.length; i += 500) {
    const { data } = await admin.from('profiles').select('id, email, full_name').in('id', proIds.slice(i, i + 500));
    (data || []).forEach((p: any) => proEmails.set(p.id, p.email || p.full_name || p.id));
  }
  const proUsers = proIds
    .map((id) => {
      const info = pro.byUser.get(id)!;
      return {
        id, email: proEmails.get(id) || id, type: info.type, label: PRO_LABEL[info.type], expires: info.expires, since: info.since, mark: info.mark,
        assumed: info.type === 'paid_personal' && !info.mark ? defaultPersonalAmount(info) : null,
      };
    })
    .sort((a, b) => a.type.localeCompare(b.type) || (a.expires || 'z').localeCompare(b.expires || 'z'));

  return NextResponse.json({
    source: razorpayError ? 'database' : 'razorpay',
    razorpayError,
    pro: {
      total: pro.total,
      paid: pro.paid,
      free: pro.free,
      types: PRO_TYPES.map((t) => ({ ...t, count: pro.counts[t.type] })),
      users: proUsers,
      marksReady: pro.marksReady,
    },
    totals,
    byProduct,
    byMonth,
    byCampaign,
    renewals: keep,
    activeAutopay: keep.filter((r) => r.renews).length,
    expectedNext30,
    recent: pays.slice(0, 100).map(({ user_id, ...p }) => ({ ...p, at: new Date(p.at).toISOString() })),
  });
}
