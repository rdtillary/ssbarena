import crypto from 'crypto';
import { createLiveAdminSupabase } from '@/lib/supabase/admin';
import { getRazorpay } from '@/lib/razorpay-sub';
import { getSeries } from '@/lib/exams';
import { NDA2_GUIDE_PRICE_INR, NDA2_GUIDE_PRODUCT } from '@/lib/nda2-guide';
import { PRO_PRICE_INR } from '@/lib/pricing';
import { loadProBreakdown, defaultPersonalAmount, readAll } from '@/lib/pro-breakdown';
import { countAutopay, loadAutopay } from '@/lib/autopay';
import { COLLAB_PATH, COLLAB_WORDS } from '@/lib/collab';
import { backupRunning } from '@/lib/backup';
import { healthReport } from '@/lib/ops-report';
import { scrub } from '@/lib/ops';
import { esc, sendMessage, tg, TelegramError } from '@/lib/telegram';

/**
 * Telegram channel reports. Runs on this server only (started every 2 minutes by Supabase pg_cron
 * through /api/ops/telegram, and right after a Razorpay webhook). Each tick looks at Razorpay, the
 * database, TR Pilot and GitHub, writes new events to telegram_outbox (the key stops repeats), then
 * sends what is waiting. "Site is down" comes from the database: supabase/migrations/20261224_*.sql.
 */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const IST = 5.5 * HOUR;
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://ssbarena.onrender.com').replace(/\/$/, '');
const TRPILOT = 'https://trpilot.vercel.app';

const istDay = (t: number) => new Date(t + IST).toISOString().slice(0, 10);
const istStart = (day: string) => new Date(`${day}T00:00:00+05:30`).getTime();
const istTime = (t: number) =>
  new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const rs = (n: number) => `₹${(Math.round(n * 100) / 100).toLocaleString('en-IN')}`;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

type Ev = { key: string; kind: string; body: string; silent?: boolean };
type State = {
  baselined?: Record<string, boolean>;
  at?: Record<string, number>;
  problems?: Record<string, string>;
  commit?: string; commitAt?: number;
  started?: number;
  reels?: Record<string, string>; // TR Pilot reel id -> title, to notice removed ones
  sourceErrors?: Record<string, number>;
};
type Ctx = { admin: any; now: number; state: State; details: boolean; dry: boolean; found: Ev[]; errors: string[] };

function check(res: { data: any; error: any }) {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/** Saves events not seen before. The first run of a source only remembers what already exists. */
async function add(c: Ctx, source: string, events: Ev[], baseline = true) {
  const base = c.now + c.found.length;
  c.found.push(...events);
  if (c.dry) return;
  const first = baseline && !c.state.baselined?.[source];
  const nowIso = new Date(c.now).toISOString();
  const rows = Array.from(new Map(events.map((e) => [e.key, e])).values()).map((e, i) => ({
    created_at: new Date(base + i).toISOString(), // keeps their order
    key: e.key, kind: e.kind, body: first ? null : e.body, silent: Boolean(e.silent), skipped: first, sent_at: first ? nowIso : null,
  }));
  for (let i = 0; i < rows.length; i += 200) {
    check(await c.admin.from('telegram_outbox').upsert(rows.slice(i, i + 200), { onConflict: 'key', ignoreDuplicates: true }));
  }
  if (first) c.state.baselined = { ...c.state.baselined, [source]: true };
}

// ---------------------------------------------------------------- money

async function listPayments(from: number, to?: number) {
  const rz = getRazorpay();
  const out: any[] = [];
  for (let skip = 0; skip < 20_000; skip += 100) {
    const page: any = await rz.payments.all({ from: Math.floor(from / 1000), ...(to ? { to: Math.floor(to / 1000) } : {}), count: 100, skip });
    const items = page?.items || [];
    out.push(...items);
    if (items.length < 100) break;
  }
  return out;
}

const paid = (p: any) => p.status === 'captured' || p.status === 'refunded';
const net = (p: any) => (p.amount - (p.amount_refunded || 0)) / 100;
const notesOf = (p: any) => (p.notes && !Array.isArray(p.notes) ? p.notes : {}) as Record<string, string>;

/** What each payment was for and who paid, from our own tables. */
async function describe(admin: any, pays: any[]) {
  const by = async (table: string, col: string, cols: string, ids: string[]) => {
    const m = new Map<string, any>();
    const uniq = Array.from(new Set(ids.filter(Boolean)));
    for (let i = 0; i < uniq.length; i += 150) {
      for (const r of check(await admin.from(table).select(cols).in(col, uniq.slice(i, i + 150)))) m.set(r[col], r);
    }
    return m;
  };
  const ids = pays.map((p) => p.id);
  const [orders, subPays, guides, batches] = await Promise.all([
    by('payment_orders', 'razorpay_order_id', 'razorpay_order_id, user_id, plan, status', pays.map((p) => p.order_id)),
    by('subscription_payments', 'razorpay_payment_id', 'razorpay_payment_id, razorpay_subscription_id, user_id, created_at', ids),
    by('guide_students', 'payment_id', 'payment_id, user_id, name, email', ids),
    by('institute_payments', 'payment_id', 'payment_id', ids),
  ]);
  return new Map(
    pays.map((p) => {
      const notes = notesOf(p);
      const order = orders.get(p.order_id);
      const subPay = subPays.get(p.id);
      const guide = guides.get(p.id);
      const plan = String(order?.plan || '');
      let product = 'Product not known';
      if (notes.product === NDA2_GUIDE_PRODUCT || guide) product = 'NDA 2 guide';
      else if (notes.product === 'shop') product = 'T-shirt order';
      else if (plan === 'lifetime') product = 'Lifetime Pass';
      else if (plan.startsWith('exam:')) product = `Capsule: ${getSeries(plan.slice(5))?.short || plan.slice(5)}`;
      else if (plan.startsWith('pack:')) product = `Mini pack: ${plan.slice(5)}`;
      else if (plan.startsWith('months:')) product = `Pro, ${plural(Number(plan.slice(7)), 'month')}`;
      else if (order) product = 'Pro (one-time)';
      else if (batches.has(p.id) || notes.batch_id) product = 'Coaching batch';
      else if (subPay || p.invoice_id) product = 'Pro autopay';
      else if (p.amount === NDA2_GUIDE_PRICE_INR * 100) product = 'NDA 2 guide';
      return [p.id, { product, order, subPay, guide, batch: batches.has(p.id), userId: (order?.user_id || subPay?.user_id || guide?.user_id || notes.user_id || null) as string | null }];
    })
  );
}

async function people(admin: any, ids: (string | null)[]) {
  const m = new Map<string, any>();
  const uniq = Array.from(new Set(ids.filter(Boolean))) as string[];
  for (let i = 0; i < uniq.length; i += 150) {
    for (const r of check(await admin.from('profiles').select('id, full_name, email, phone').in('id', uniq.slice(i, i + 150)))) m.set(r.id, r);
  }
  return m;
}

const maskEmail = (e: string) => e.replace(/^(.{1,2})[^@]*@/, '$1***@');

/** "Rahul (ra***@gmail.com)", or full name, email and phone when that is switched on. */
function who(details: boolean, person: any, email?: string, phone?: string, name?: string) {
  const full = String(person?.full_name || name || '').trim();
  const mail = String(person?.email || email || '').trim();
  const junk = /^void@razorpay/i.test(mail);
  if (details) return esc([full, junk ? '' : mail, person?.phone || phone].filter(Boolean).join(', ') || 'Unknown buyer');
  // Phone sign-ups have the number as name and email; show only its last digits.
  const number = [full, mail.split('@')[0]].map((x) => x.replace(/\D/g, '')).find((x) => x.length >= 10);
  if (number && (/^\+?[\d\s-]+$/.test(full) || /@phone\./.test(mail))) return `${/\d/.test(full) ? 'Phone user' : esc(full.split(/\s+/)[0]) || 'Phone user'} (******${number.slice(-4)})`;
  const first = full.split(/\s+/)[0];
  return esc([first, mail && !junk ? (first ? `(${maskEmail(mail)})` : maskEmail(mail)) : ''].filter(Boolean).join(' ') || 'Unknown buyer');
}

async function money(c: Ctx) {
  const pays = await listPayments(c.now - 2 * DAY);
  // Only look up payments that are not reported yet, to keep database traffic small.
  const failKey = (p: any) => `fail:${p.id}`;
  const keysOf = (p: any) => (paid(p) ? [`pay:${p.id}`] : p.status === 'failed' ? [failKey(p)] : []);
  const wanted = pays.flatMap(keysOf);
  const seen = new Set<string>();
  for (let i = 0; i < wanted.length; i += 100) {
    for (const r of check(await c.admin.from('telegram_outbox').select('key').in('key', wanted.slice(i, i + 100)))) seen.add(r.key);
  }
  const age = (p: any) => c.now - p.created_at * 1000;
  // Paid but not unlocked shows only after a while, so captured payments of the last 2 hours are checked again.
  const look = pays.filter((p) => keysOf(p).some((k) => !seen.has(k)) || (paid(p) && age(p) < 2 * HOUR) || p.status === 'authorized');
  const info = await describe(c.admin, look);
  const users = await people(c.admin, look.map((p) => info.get(p.id)!.userId));
  const today = istDay(c.now);
  const evs: Ev[] = [];

  for (const p of [...look].sort((a, b) => a.created_at - b.created_at)) {
    const d = info.get(p.id)!;
    const notes = notesOf(p);
    const person = who(c.details, d.userId ? users.get(d.userId) : null, d.guide?.email || p.email, p.contact, d.guide?.name || notes.name);
    if (paid(p)) {
      const known = notes.product === 'shop' || d.order || d.subPay || d.guide || d.batch;
      if (!seen.has(`pay:${p.id}`) && (known || age(p) > 4 * MIN)) {
        let renewal = false;
        if (d.subPay) {
          const { count } = await c.admin.from('subscription_payments').select('razorpay_payment_id', { count: 'exact', head: true })
            .eq('razorpay_subscription_id', d.subPay.razorpay_subscription_id).lt('created_at', d.subPay.created_at);
          renewal = Boolean(count);
        }
        const from = (await paymentSources(c.admin, [p], info)).get(p.id);
        const day = istDay(p.created_at * 1000);
        const upTo = pays.filter((q) => paid(q) && istDay(q.created_at * 1000) === day && q.created_at <= p.created_at);
        const isPro = /^(Pro|Lifetime|Capsule)/.test(d.product);
        evs.push({
          key: `pay:${p.id}`, kind: 'sale',
          body: [
            `${renewal ? '🔁' : isPro ? '⭐' : '🛒'} <b>${renewal ? 'Autopay renewed' : isPro ? 'New Pro' : 'New purchase'}: ${rs(p.amount / 100)}</b>`,
            esc(d.product),
            notes.product === 'shop' ? esc(notes.items) : '',
            person,
            from && from !== 'Not tracked' ? `From: ${esc(from)}` : '',
            `${p.method ? `${esc(p.method.toUpperCase())}, ` : ''}${istTime(p.created_at * 1000)}`,
            `${day === today ? 'Today' : 'That day'} so far: <b>${rs(upTo.reduce((n, q) => n + net(q), 0))}</b> from ${plural(upTo.length, 'payment')}`,
          ].filter(Boolean).join('\n'),
        });
      }
      const locked = d.order ? d.order.status !== 'paid' : !known && p.invoice_id;
      if (p.status === 'captured' && locked && age(p) > 15 * MIN) {
        evs.push({ key: `locked:${p.id}`, kind: 'failure', body: `🚨 <b>Paid but not unlocked: ${rs(p.amount / 100)}</b>\n${esc(d.product)}\n${person}\nRazorpay took the money, but the site has not marked it paid. Payment ${esc(p.id)}` });
      }
    } else if (p.status === 'failed') {
      if (seen.has(failKey(p))) continue;
      evs.push({
        key: failKey(p), kind: 'failed_payment', silent: true,
        body: `❌ <b>Payment failed: ${rs(p.amount / 100)}</b>\n${esc(d.product)}\n${person}\nReason: ${esc(String(p.error_description || p.error_reason || 'not given').slice(0, 220))}\n${istTime(p.created_at * 1000)}`,
      });
    } else if (p.status === 'authorized' && age(p) > 30 * MIN) {
      evs.push({ key: `auth:${p.id}`, kind: 'failure', body: `🟠 <b>Payment stuck: ${rs(p.amount / 100)}</b>\n${person}\nAuthorised but not captured. Capture it in Razorpay or it goes back to the buyer. Payment ${esc(p.id)}` });
    }
  }
  await add(c, 'money', evs);

  const refunds: any = await getRazorpay().refunds.all({ from: Math.floor((c.now - 2 * DAY) / 1000), count: 100 });
  await add(c, 'refunds', (refunds?.items || []).map((r: any) => ({
    key: `refund:${r.id}`, kind: 'refund', body: `↩️ <b>Refund: ${rs(r.amount / 100)}</b>\nPayment ${esc(r.payment_id)}, ${esc(r.status)}`,
  })));
}

// ---------------------------------------------------------------- database events

const SUB_TEXT: Record<string, string> = {
  cancelling: '👋 <b>Autopay cancelled on the site</b>\nPro stays till the paid month ends.',
  cancelled: '👋 <b>Autopay cancelled</b>',
  paused: '⏸ <b>Autopay paused by the user</b>',
  pending: '🟠 <b>Autopay charge failing</b>\nRazorpay is retrying.',
  halted: '🔴 <b>Autopay stopped</b>\nEvery retry of the charge failed.',
};

async function database(c: Ctx) {
  const since = new Date(c.now - 2 * DAY).toISOString();
  const [subs, pros, marks, institutes] = await Promise.all([
    c.admin.from('subscriptions').select('razorpay_subscription_id, user_id, status, current_end').in('status', Object.keys(SUB_TEXT)).order('id', { ascending: false }).limit(1000).then(check),
    c.admin.from('profiles').select('id, full_name, email, phone, pro_since, pro_expires_at').eq('is_pro', true).gt('pro_since', since).lt('pro_since', new Date(c.now - 5 * MIN).toISOString()).then(check),
    c.admin.from('manual_pro_marks').select('user_id, paid, amount_inr, updated_at').eq('paid', true).gt('updated_at', since).then(check),
    c.admin.from('institutes').select('id, name, created_at').gt('created_at', since).then(check),
  ]);
  const evs: Ev[] = [];

  // Pro that did not come from a payment on the site: given by hand or a referral reward.
  const ids = pros.map((p: any) => p.id);
  if (ids.length) {
    const [o, s, e] = await Promise.all([
      c.admin.from('payment_orders').select('user_id').eq('status', 'paid').in('user_id', ids).then(check),
      c.admin.from('subscription_payments').select('user_id').in('user_id', ids).then(check),
      c.admin.from('exam_purchases').select('user_id').gt('amount_paise', 0).in('user_id', ids).then(check),
    ]);
    const bought = new Set([...o, ...s, ...e].map((r: any) => r.user_id));
    for (const p of pros) {
      if (bought.has(p.id)) continue;
      evs.push({ key: `given:${p.id}:${p.pro_since}`, kind: 'pro_given', body: `🎁 <b>Pro given without a site payment</b>\n${who(c.details, p)}\n${p.pro_expires_at ? `Till ${istTime(new Date(p.pro_expires_at).getTime())}` : 'No expiry'}` });
    }
  }
  // Names are looked up only for autopay changes not reported yet: the list holds every
  // cancelled subscription ever, and reading all their profiles every run wasted egress.
  const subKey = (x: any) => `sub:${x.razorpay_subscription_id}:${x.status}`;
  const seenSubs = new Set<string>();
  const subKeys = subs.map(subKey);
  for (let i = 0; i < subKeys.length; i += 100) {
    for (const r of check(await c.admin.from('telegram_outbox').select('key').in('key', subKeys.slice(i, i + 100)))) seenSubs.add(r.key);
  }
  const newSubs = subs.filter((x: any) => !seenSubs.has(subKey(x)));
  const users = await people(c.admin, [...marks, ...(c.state.baselined?.database ? newSubs.slice(0, 300) : [])].map((r: any) => r.user_id));
  for (const m of marks) {
    evs.push({ key: `mark:${m.user_id}:${m.updated_at}`, kind: 'direct', body: `💵 <b>Paid you directly: ${rs(Number(m.amount_inr))}</b>\n${who(c.details, users.get(m.user_id))}` });
  }
  for (const s of c.state.baselined?.database ? newSubs : subs) {
    evs.push({ key: `sub:${s.razorpay_subscription_id}:${s.status}`, kind: s.status === 'pending' || s.status === 'halted' ? 'failure' : 'cancel', silent: true, body: `${SUB_TEXT[s.status]}\n${who(c.details, users.get(s.user_id))}` });
  }
  for (const i of institutes) evs.push({ key: `inst:${i.id}`, kind: 'institute', body: `🏫 <b>New coaching institute</b>\n${esc(i.name)}` });
  await add(c, 'database', evs);
}

// ---------------------------------------------------------------- TR Pilot (trial reels)

async function getJson(url: string) {
  const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json();
}

/** TR Pilot's own log lines, minus its housekeeping. Returns null for lines not worth a message. */
export function trLine(log: { type?: string; message?: string }): { icon: string; kind: string } | null {
  const m = String(log.message || '');
  if (/^Auto Cron|^Updated settings|^Submitted |^Rewrote|^Synced/i.test(m) || log.type === 'ai' || log.type === 'analytics') return null;
  // missedSlots() already said so, on the same day.
  if (/^Alert \(slot_missed\)/i.test(m)) return null;
  if (/could not delete/i.test(m)) return { icon: '⚠️', kind: 'failure' };
  if (/delet|removed|pruned/i.test(m)) return { icon: '🗑', kind: 'trial_deleted' };
  if (log.type === 'error' || /fail/i.test(m)) return { icon: '⚠️', kind: 'failure' };
  if (/trial reel live/i.test(m)) return { icon: '🎬', kind: 'trial_uploaded' };
  if (/youtube/i.test(m)) return { icon: '▶️', kind: 'youtube' };
  if (/main feed|slot [ab]|published/i.test(m)) return { icon: '📢', kind: 'main_post' };
  return { icon: 'ℹ️', kind: 'trpilot' };
}

async function trpilot(c: Ctx) {
  const j = await getJson(`${TRPILOT}/api/reels`);
  const evs: Ev[] = [];
  for (const l of [...(j.logs || [])].reverse()) {
    const t = trLine(l);
    if (!t) continue;
    evs.push({ key: `tr:${l.id}`, kind: t.kind, silent: t.kind !== 'failure', body: `${t.icon} <b>TR Pilot</b>\n${esc(String(l.message).slice(0, 500))}` });
  }
  const reels = j.reels || [];
  const live = reels.filter((r: any) => r.status === 'trial_live').length;
  for (const r of reels) {
    evs.push({ key: `trnew:${r.id}`, kind: 'trial_queued', silent: true, body: `📥 <b>New reel in TR Pilot</b>\n${esc(r.title)}\n${live} trials live, ${reels.filter((x: any) => x.status === 'queued').length} waiting` });
  }
  await add(c, 'trpilot', evs);

  const alerts: Ev[] = [];
  const ids = new Set(reels.map((r: any) => r.id));
  for (const [id, title] of Object.entries(c.state.reels || {})) {
    const logged = (j.logs || []).some((l: any) => trLine(l)?.kind === 'trial_deleted' && (l.reelId === id || String(l.message).includes(title)));
    // An empty list means TR Pilot had a hiccup, not that everything was deleted.
    if (!ids.has(id) && !logged && reels.length) alerts.push({ key: `trgone:${id}`, kind: 'trial_deleted', silent: true, body: `🗑 <b>Reel removed from TR Pilot</b>\n${esc(title)}` });
  }
  if (reels.length) c.state.reels = Object.fromEntries(reels.map((r: any) => [r.id, r.title]));
  for (const r of reels) {
    const at = new Date(r.updatedAt).getTime();
    if (/ing_|ing$/.test(r.status) && c.now - at > 3 * HOUR) {
      alerts.push({ key: `trstuck:${r.id}:${r.status}:${r.updatedAt}`, kind: 'failure', body: `⚠️ <b>Reel stuck in TR Pilot</b>\n${esc(r.title)}\nStill "${esc(String(r.status).replace(/_/g, ' '))}" since ${istTime(at)}` });
    }
  }
  const last = new Date(j.cronStatus?.lastRunAt || 0).getTime();
  if (last && c.now - last > 3 * HOUR && !j.automationPaused) {
    alerts.push({ key: `trcron:${j.cronStatus.lastRunAt}`, kind: 'failure', body: `⚠️ <b>TR Pilot's automatic run has stopped</b>\nLast run: ${istTime(last)}. Until it runs again, reels are not posted or cleaned up by themselves.` });
  }
  await add(c, 'trpilot_alerts', [...alerts, ...missedSlots(j, c.now), ...(await missedLalit(j, c.now)), ...deleteToday(j, c.now), ...lowStock(j, c.now)], false);
  await add(c, 'reel_hits', risingReels(reels));
}

/**
 * Once a day, from 8 PM: the trial reels that can be deleted by hand, because no app may delete on Instagram.
 * It is optional since 2 January 2027: with 20 up, new trials wait and the main page goes on.
 */
export function deleteToday(j: any, now: number): Ev[] {
  const list: { title: string; link: string; why: string }[] = j.toDelete || [];
  const day = istDay(now);
  if (!list.length || now < istStart(day) + 20 * HOUR) return [];
  return [{
    key: `trdelete:${day}`, kind: 'trial_to_delete',
    body: [
      `🧹 <b>If you have a minute: delete ${list.length === 1 ? 'this trial reel' : `these ${list.length} trial reels`}</b>`,
      `${j.trialsUp} of 20 places are taken. Free places let new reels be tested. If you skip this, the main page still gets its 3 reels a day.`,
      '',
      ...list.map((r, i) => `${i + 1}. <a href="${esc(r.link)}">${esc(r.title)}</a>\n     ${esc(r.why)}`),
      '',
      'Open each one from its link here. If its reel is on the main page, that post must stay.',
    ].join('\n'),
  }];
}

/** From 9 AM, at most once in 3 days for each kind: it lasts less than 10 days. TR Pilot counts (its supplyOf). */
export function lowStock(j: any, now: number): Ev[] {
  const day = istDay(now);
  if (now < istStart(day) + 9 * HOUR) return [];
  return (j.supply || [])
    .filter((s: any) => typeof s.days === 'number' && s.days < 10)
    .map((s: any) => ({
      key: `lowstock:${s.key}:${Math.floor(istStart(day) / DAY / 3)}`, kind: 'low_stock',
      body: lowText(s.label, s.days, s.count),
    }));
}
const lowText = (label: string, days: number, count: number) =>
  `📉 <b>${esc(label)}: ${count ? `enough for ${days < 1 ? 'less than a day' : plural(days, 'day')}` : 'none left'}</b>\n${count ? `${plural(count, 'reel')} waiting.` : `The next one is due ${days < 1 ? 'now' : `in ${plural(days, 'day')}`}.`} Until new ones come, old hits and tested reels fill the gaps.`;

const GALTI = 'https://raw.githubusercontent.com/rdtillary/Voxtoon-factory-/claude/project-thread-jukkgn/galti/queue.json';

/** The same for "5 galtiyan", which has its own queue on GitHub, one reel a day at 1 PM. */
export function lowGalti(queue: any, now: number): Ev[] {
  const count = (queue?.reels || []).filter((r: any) => !r.posted).length;
  return Array.isArray(queue?.reels) ? lowStock({ supply: [{ key: 'galti', label: '5 galtiyan reels', count, days: count }] }, now) : [];
}

const clock = (t: number) => new Date(t).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });

/** Reels that pass 3 times the usual first-day views while they are still in their first 24 hours. */
export function risingReels(reels: any[]): Ev[] {
  const points = (r: any): { views: number; age: number }[] => {
    const start = new Date(r.trialUploadedAt || 0).getTime();
    if (!start) return [];
    return [...(r.analytics?.viewsHistory || []), { views: r.analytics?.views, timestamp: r.analytics?.syncedAt }]
      .map((x: any) => ({ views: Number(x.views || 0), age: new Date(x.timestamp || 0).getTime() - start }))
      .filter((x) => x.age > 0 && x.age <= DAY);
  };
  // The usual number comes from reels that were checked at least once late in their first day.
  const usual = reels.map(points).filter((l) => l.some((x) => x.age > 8 * HOUR)).map((l) => Math.max(...l.map((x) => x.views))).sort((a, b) => a - b);
  if (usual.length < 5) return [];
  const typical = usual[Math.floor(usual.length / 2)];
  const bar = Math.max(3000, typical * 3);
  return reels.flatMap((r) => {
    const hit = points(r).filter((x) => x.views >= bar).sort((a, b) => a.age - b.age)[0];
    if (!hit) return [];
    const title = r.trialPermalink ? `<a href="${esc(r.trialPermalink)}">${esc(r.title)}</a>` : esc(r.title);
    const skip = r.analytics?.skipRate != null ? `\nSkip rate: ${r.analytics.skipRate}%` : '';
    return [{ key: `rising:${r.id}`, kind: 'reel_rising', body: `🚀 <b>This reel is taking off</b>\n${title}\n${hit.views.toLocaleString('en-IN')} views in ${plural(Math.max(1, Math.round(hit.age / HOUR)), 'hour')}. A usual reel gets about ${typical.toLocaleString('en-IN')} on its first day.${skip}` }];
  });
}

/** TR Pilot's own main profile times today (6 AM, and 11 AM once Lalit has ended) that passed an hour ago without a post. */
export function missedSlots(j: any, now: number): Ev[] {
  const plan = j.autoPublishConfig;
  if (!plan?.enabled || j.automationPaused || !(j.reels || []).length) return [];
  const day = istDay(now);
  const slots = (plan.times || []).map((t: string) => new Date(`${day}T${t}:00+05:30`).getTime()).filter((t: number) => t).sort((a: number, b: number) => a - b);
  // The 1 PM reel has its own alert, missedStory(). A reel with a job (Pro promo, exam, sponsor) is TR Pilot's own. Until 26 December 2026 it was counted here.
  const done = j.reels.filter((r: any) => r.publishedAt && (r.destination !== 'main' || r.job || day < '2026-12-27') && new Date(r.publishedAt).getTime() <= now && istDay(new Date(r.publishedAt).getTime()) === day).length;
  const last = new Date(j.cronStatus?.lastRunAt || 0).getTime();
  return slots.flatMap((t: number, i: number) =>
    now < t + HOUR || done > i
      ? []
      : [{ key: `slot:${day}:${i}`, kind: 'failure', body: `⏰ <b>The ${clock(t)} reel did not post</b>\nTR Pilot has put ${done} of ${slots.length} reels on your main profile today.${last ? `\nTR Pilot last ran: ${istTime(last)}` : ''}` }]
  );
}

const LALIT = 'https://raw.githubusercontent.com/rdtillary/Voxtoon-factory-/claude/project-thread-lnb5nw/lalit/schedule.json';

/** "Lalit ki SSB" is due at 11 AM on the days in its own plan. TR Pilot tries once more in the afternoon, so say it only after that. */
export async function missedLalit(j: any, now: number, plan: () => Promise<any> = () => getJson(LALIT)): Promise<Ev[]> {
  const day = istDay(now);
  if (now < istStart(day) + 18.5 * HOUR || !(j.reels || []).length) return [];
  if (j.reels.some((r: any) => r.destination === 'main' && /\blalit\b/i.test(r.title) && r.publishedAt && istDay(new Date(r.publishedAt).getTime()) === day)) return [];
  const today = (await plan().catch(() => null))?.[day];
  return today ? [{ key: `nolalit:${day}`, kind: 'failure', body: `⏰ <b>The 11 AM Lalit reel did not post</b>\n${esc(today.title)}` }] : [];
}

// ---------------------------------------------------------------- collaborations

/** Hides phone numbers and emails that someone typed inside a message. */
export const hideContacts = (s: string) =>
  s.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, (e) => maskEmail(e)).replace(/\+?\d[\d\s-]{8,}\d/g, (n) => (n.replace(/\D/g, '').length >= 10 ? `******${n.replace(/\D/g, '').slice(-4)}` : n));

function collabText(c: Ctx, r: any) {
  const show = (v: string) => esc(c.details ? v : hideContacts(v));
  return [
    `<b>${show(r.brand)}</b> (${esc(r.kind)})`,
    `${show(r.name)}, ${show(r.contact)}`,
    r.link ? show(r.link) : null,
    r.budget ? `Budget: ${show(r.budget)}` : null,
    '',
    show(String(r.message).slice(0, 700)),
  ].filter((l) => l !== null).join('\n');
}

/** New requests from the /collaborate form, and Ask Anything messages that sound like one. */
async function collabs(c: Ctx) {
  const since = new Date(c.now - 2 * DAY).toISOString();
  const [forms, chats] = await Promise.all([
    c.admin.from('collab_requests').select('*').gt('created_at', since).order('id').then(check),
    c.admin.from('candidate_messages').select('id, user_id, body, created_at').eq('sender', 'user').gt('created_at', since).order('created_at', { ascending: false }).limit(1000).then(check),
  ]);
  await add(c, 'collab_forms', forms.map((r: any) => ({
    key: `collab:${r.id}`, kind: 'collab', body: `🤝 <b>New collaboration request</b>\n${collabText(c, r)}\n\n<a href="${SITE}/admin/collabs">Open full details</a>`,
  })), false);
  const asks = chats.filter((m: any) => COLLAB_WORDS.test(m.body)).reverse();
  const users = await people(c.admin, asks.map((m: any) => m.user_id));
  // One alert per person per day, however long the chat gets.
  await add(c, 'collab_chats', asks.map((m: any) => ({
    key: `collabchat:${m.user_id}:${istDay(new Date(m.created_at).getTime())}`, kind: 'collab',
    body: `🤝 <b>Collaboration mentioned in Ask Anything</b>\n${who(c.details, users.get(m.user_id))}\n\n${esc(c.details ? m.body.slice(0, 700) : hideContacts(m.body.slice(0, 700)))}\n\n<a href="${SITE}/admin/chats">Open the chat</a>`,
  })));
}

async function collabsNow(c: Ctx) {
  const rows = check(await c.admin.from('collab_requests').select('*').order('id', { ascending: false }).limit(8));
  return ['🤝 <b>Latest collaboration requests</b>', ...(rows.length ? rows.map((r: any) => `${istTime(new Date(r.created_at).getTime())}\n${collabText(c, { ...r, message: r.message.slice(0, 200) })}`) : [`None yet. The form is at ${SITE}${COLLAB_PATH}`])].join('\n\n');
}

const STORIES = 'https://raw.githubusercontent.com/rdtillary/Voxtoon-factory-/claude/project-thread-3g8wwc/blender/army/factory.json';

/** The daily 3D story reel, posted to the main profile at 1 PM. The factory notes each post in this file. */
async function stories(c: Ctx) {
  const { made = {}, posted = {}, other = {} } = await getJson(STORIES);
  await add(c, 'stories', Object.entries<any>(posted).map(([name, p]) => ({ key: `story:${name}`, kind: 'main_post', silent: true, body: `📢 <b>3D story reel posted</b>\n<a href="${esc(p.url)}">${esc(name.replace(/-/g, ' '))}</a>` })), false);
  const reels = await getJson(`${TRPILOT}/api/reels`).catch(() => null);
  const queue = await getJson(GALTI).catch(() => null);
  await add(c, 'stories_alerts', [...missedStory(made, posted, c.now, other, reels?.filledToday), ...lowGalti(queue, c.now)], false);
}

/** `other` holds the days on which a different kind of reel ("5 galtiyan") took the 1 PM place: { "2026-12-29": "galti" }. */
export function missedStory(made: Record<string, unknown>, posted: Record<string, any>, now: number, other: Record<string, unknown> = {}, filled: { place: string; title: string; at: string }[] = []): Ev[] {
  const day = istDay(now);
  // Due at 1 PM. The factory looks once more at 2:20 PM, so say it only after that.
  if (now < istStart(day) + 14.75 * HOUR || other[day] || Object.values(posted).some((p) => p.date === day)) return [];
  const ready = Object.keys(made).filter((n) => !posted[n]).length;
  const instead = filled.find((f) => f.place === '13:00');
  return [{ key: `nostory:${day}`, kind: 'failure', body: `⏰ <b>The 1 PM reel did not post</b>\n${instead ? `Another reel takes its place: ${esc(instead.title)}.\n` : ''}Finished 3D stories waiting: ${ready}.` }];
}

// ---------------------------------------------------------------- GitHub (reel factory, website deploys)

async function github(c: Ctx) {
  // Asked by the database, not from here: see supabase/migrations/20261224_telegram_github.sql.
  const j = check(await c.admin.rpc('telegram_github'));
  if (j.first) return;
  if (j.errors?.length) c.errors.push(`github: ${j.errors.join(', ')}`);
  if (j.errors?.length >= 4) throw new Error(`GitHub: ${j.errors.join(', ')}`);
  const failed: Ev[] = (j.runs || []).map((r: any) => ({
    key: `run:${r.id}:${r.attempt}`, kind: 'failure', body: `⚠️ <b>GitHub job failed: ${esc(r.name)}</b>\n${esc(r.title)}\n<a href="${esc(r.url)}">Open the run</a>`,
  }));
  await add(c, 'github_runs', failed);
  if (j.releases) {
    await add(c, 'github_reels', j.releases.map((r: any) => ({ key: `rel:${r.id}`, kind: 'reel_made', silent: true, body: `🎞 <b>Reel ready from the factory</b>\n<a href="${esc(r.url)}">${esc(r.name)}</a>` })));
  }

  const mine = process.env.RENDER_GIT_COMMIT;
  const head = j.commits?.[0];
  if (!mine || !head) return;
  if (c.state.commit && c.state.commit !== mine) {
    const title = j.commits.find((x: any) => x.sha === mine)?.title || `Version ${mine.slice(0, 7)}`;
    await add(c, 'deploy', [{ key: `deploy:${mine}`, kind: 'deploy', silent: true, body: `🚀 <b>Website updated</b>\n${esc(title)}` }], false);
  }
  if (c.state.commit !== mine) c.state.commitAt = c.now;
  c.state.commit = mine;
  const pushed = new Date(head.at).getTime();
  // GitHub's list was asked for on the last run, so just after an update it can be older than the site.
  // A version missing from the list is behind only if the newest push came after that version went live.
  const at = j.commits.findIndex((x: any) => x.sha === mine);
  const behind = at > 0 || (at < 0 && !!c.state.commitAt && pushed > c.state.commitAt);
  if (behind && c.now - pushed > 40 * MIN) {
    await add(c, 'deploy', [{ key: `nodeploy:${head.sha}`, kind: 'failure', body: `⚠️ <b>Website update did not go live</b>\n${esc(head.title)}\nIt was pushed ${istTime(pushed)}. The site still runs the older version. Check Render, Events.` }], false);
  }
}

// ---------------------------------------------------------------- health

async function health(c: Ctx) {
  const { problems } = await healthReport();
  const day = istDay(c.now);
  const now: Record<string, string> = {};
  for (const p of problems) now[p.replace(/[\d.]+/g, '#').slice(0, 120)] = p;
  const old = c.state.problems || {};
  const evs: Ev[] = [];
  for (const [k, p] of Object.entries(now)) if (!old[k]) evs.push({ key: `bad:${day}:${k}`, kind: 'failure', body: `🟠 <b>Needs a look</b>\n${esc(p)}` });
  for (const [k, p] of Object.entries(old)) if (!now[k]) evs.push({ key: `fixed:${day}:${k}`, kind: 'fixed', silent: true, body: `✅ <b>Fixed</b>\nWas: ${esc(p)}` });
  await add(c, 'health', evs, false);
  c.state.problems = now;
}

// ---------------------------------------------------------------- daily report (just after midnight IST)

async function daily(c: Ctx) {
  const day = istDay(c.now - DAY);
  const key = `daily:${day}`;
  if (!c.dry && check(await c.admin.from('telegram_outbox').select('key').eq('key', key)).length) return;
  await add(c, 'daily', [{ key, kind: 'daily', body: await dayReport(c, day) }], false);
}

/** Money paid to rd directly (UPI or cash) between two times, counted the same way as the Revenue page. */
function directMoney(pro: Awaited<ReturnType<typeof loadProBreakdown>>, start: number, end: number) {
  let n = 0;
  const within = (t: number) => t >= start && t < end;
  for (const m of pro.marks as any[]) if (m.paid && within(new Date(m.paid_on ? `${m.paid_on}T12:00:00+05:30` : m.updated_at).getTime())) n += Number(m.amount_inr);
  pro.byUser.forEach((i) => {
    if (i.type === 'paid_personal' && !i.mark && i.since && within(new Date(i.since).getTime())) n += defaultPersonalAmount(i);
  });
  return n;
}

/** The full report of one IST day; for today, what has happened so far. */
async function dayReport(c: Ctx, day: string): Promise<string> {
  const a = istStart(day);
  const b = a + DAY;
  const from = new Date(a).toISOString();
  const to = new Date(b).toISOString();
  const monthStart = istStart(`${day.slice(0, 7)}-01`);
  const all = await listPayments(Math.min(monthStart, a - DAY), b - 1000);
  const inDay = (p: any, start: number) => p.created_at * 1000 >= start && p.created_at * 1000 < start + DAY;
  const sales = all.filter((p) => paid(p) && inDay(p, a));
  const failed = all.filter((p) => p.status === 'failed' && inDay(p, a));
  const sum = (l: any[]) => l.reduce((n, p) => n + net(p), 0);
  const info = await describe(c.admin, sales);
  const products = new Map<string, { n: number; amt: number }>();
  for (const p of sales) {
    const k = info.get(p.id)!.product;
    const r = products.get(k) || { n: 0, amt: 0 };
    r.n++;
    r.amt += net(p);
    products.set(k, r);
  }

  const pro = await loadProBreakdown(c.admin, c.now);
  const direct = (start: number, end: number) => directMoney(pro, start, end);
  const count = async (table: string, col: string, f?: (q: any) => any) => {
    let q = c.admin.from(table).select('*', { count: 'exact', head: true }).gte(col, from).lt(col, to);
    if (f) q = f(q);
    const { count: n, error } = await q;
    return error ? null : (n as number);
  };
  const [signups, visits, practice, chats, renewals, active, events] = await Promise.all([
    count('profiles', 'created_at'),
    count('site_visits', 'created_at'),
    count('user_attempts', 'created_at'),
    count('candidate_messages', 'created_at', (q) => q.eq('sender', 'user')),
    c.admin.from('subscriptions').select('id', { count: 'exact', head: true }).in('status', ['active', 'authenticated']).gte('current_end', to).lt('current_end', new Date(b + DAY).toISOString()).then((r: any) => r.count),
    c.admin.from('user_activity_days').select('*', { count: 'exact', head: true }).eq('day', day).then((r: any) => r.count),
    c.admin.from('telegram_outbox').select('kind').eq('skipped', false).gte('created_at', from).lt('created_at', to).limit(1000).then(check),
  ]);
  const ev = (k: string) => events.filter((e: any) => e.kind === k).length;
  const online = sum(sales);
  const hand = direct(a, b);
  const before = sum(all.filter((p) => paid(p) && inDay(p, a - DAY))) + direct(a - DAY, a);
  const month = sum(all.filter((p) => paid(p) && p.created_at * 1000 >= monthStart)) + direct(monthStart, b);
  const fees = sales.reduce((n, p) => n + (p.fee || 0), 0) / 100;
  let tr = '';
  try {
    const s = (await getJson(`${TRPILOT}/api/reels`)).summary || {};
    tr = `Now: ${s.trialLiveCount ?? '?'} trials live, ${s.queuedCount ?? '?'} waiting`;
  } catch {
    tr = 'TR Pilot did not answer';
  }
  const problems = Object.values(c.state.problems || {});
  const blind = Object.keys(c.state.sourceErrors || {});
  const line = (label: string, v: number | null) => (v === null || v === undefined ? null : `${label}: ${v.toLocaleString('en-IN')}`);
  const title = new Date(a).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'short' });
  const body = [
    `📊 <b>${day === istDay(c.now) ? 'Today so far' : 'Daily report'}, ${title}</b>`,
    '',
    `💰 <b>Total earned: ${rs(online + hand)}</b>`,
    `Day before: ${rs(before)}`,
    `This month: ${rs(month)}`,
    '',
    ...Array.from(products.entries()).sort((x, y) => y[1].amt - x[1].amt).map(([k, v]) => `• ${esc(k)}: ${v.n} for ${rs(v.amt)}`),
    hand ? `• Paid you directly: ${rs(hand)}` : null,
    !sales.length && !hand ? '• No sales' : null,
    fees ? `Razorpay fees: ${rs(fees)}` : null,
    `Failed payments: ${failed.length}`,
    line('Autopay cancelled or paused', ev('cancel')),
    line('Autopay charges due next day', renewals),
    '',
    '👥 <b>People</b>',
    line('New signups', signups),
    line('Active users', active),
    line('Page visits', visits),
    line('Practice attempts', practice),
    line('Ask Anything messages', chats),
    `Pro users now: ${pro.total} (${pro.paid} paid, ${pro.free} free)`,
    '',
    '🎬 <b>Reels</b>',
    (c.state.started || 0) > a ? '(counted from when this channel was connected)' : null,
    `Trials uploaded: ${ev('trial_uploaded')}`,
    `Trials deleted: ${ev('trial_deleted')}`,
    `Main profile posts: ${ev('main_post')}`,
    `Made by the factory: ${ev('reel_made')}`,
    tr,
    '',
    problems.length ? `🟠 <b>Needs a look</b>` : '✅ <b>No open problems on the website</b>',
    ...problems.map((p) => `• ${esc(p)}`),
    ...blind.map((s) => `• Could not check: ${esc(s)}`),
  ];
  return body.filter((l) => l !== null).join('\n');
}

// ---------------------------------------------------------------- where buyers came from

/** A campaign link in plain words. Links are tagged by us (ReplyKaro DMs) or by Instagram (the bio link). */
function sourceName(s: { utm_source?: string | null; utm_medium?: string | null; utm_campaign?: string | null; utm_content?: string | null } | null | undefined) {
  const [source, medium, campaign] = [s?.utm_source, s?.utm_medium, s?.utm_campaign].map((x) => String(x || '').trim());
  if (!source && !campaign) return 'Not tracked';
  if (source === 'ig' && !campaign) return 'Instagram bio link';
  const place = /^(ig|instagram)$/.test(source) ? (medium === 'dm' ? 'Instagram DM' : 'Instagram') : source || 'Link';
  const content = String(s?.utm_content || '').trim();
  return campaign ? `${place}: ${campaign}${content ? ` (${content})` : ''}` : place;
}

/** The source of each payment: the link used at checkout, otherwise the link the buyer signed up from. */
async function paymentSources(admin: any, sales: any[], info: Map<string, any>) {
  const ids = Array.from(new Set(sales.map((p) => info.get(p.id)!.userId).filter(Boolean))) as string[];
  const byUser = new Map<string, any>();
  for (let i = 0; i < ids.length; i += 150) {
    for (const r of check(await admin.from('signup_sources').select('user_id, utm_source, utm_medium, utm_campaign, utm_content').in('user_id', ids.slice(i, i + 150)))) byUser.set(r.user_id, r);
  }
  return new Map(
    sales.map((p) => {
      const notes = notesOf(p);
      const signup = byUser.get(info.get(p.id)!.userId);
      if (!notes.utm_source && !notes.utm_campaign) return [p.id, sourceName(signup)];
      const same = signup && (signup.utm_source || '') === (notes.utm_source || '') && (signup.utm_campaign || '') === (notes.utm_campaign || '');
      return [p.id, sourceName(same ? signup : notes)];
    })
  );
}

async function salesBySource(c: Ctx) {
  const from = istStart(istDay(c.now - 29 * DAY));
  const weekStart = istStart(istDay(c.now - 6 * DAY));
  const sales = (await listPayments(from)).filter(paid);
  const names = await paymentSources(c.admin, sales, await describe(c.admin, sales));
  const signups = await readAll(c.admin, 'signup_sources', 'utm_source, utm_medium, utm_campaign, utm_content', (q) => q.gte('created_at', new Date(from).toISOString()).order('user_id'));
  const m = new Map<string, { n: number; amt: number; week: number; signups: number }>();
  const row = (k: string) => m.get(k) || m.set(k, { n: 0, amt: 0, week: 0, signups: 0 }).get(k)!;
  for (const p of sales) {
    const e = row(names.get(p.id)!);
    e.n++;
    e.amt += net(p);
    if (p.created_at * 1000 >= weekStart) e.week += net(p);
  }
  for (const s of signups) row(sourceName(s)).signups++;
  const list = Array.from(m.entries()).sort((a, b) => b[1].amt - a[1].amt || b[1].signups - a[1].signups);
  return [
    '🧭 <b>Sales by source, last 30 days</b>',
    `${plural(sales.length, 'payment')}, ${rs(sales.reduce((n, p) => n + net(p), 0))}`,
    ...list.slice(0, 20).map(([k, v]) => `<b>${esc(k)}</b>\n${rs(v.amt)} from ${plural(v.n, 'payment')}${v.signups ? `, ${plural(v.signups, 'signup')}` : ''}\nLast 7 days: ${rs(v.week)}`),
    'A DM link shows its keyword. The bio link cannot show which reel sent the person. "Not tracked" means they opened the site without a tagged link.',
  ].join('\n\n');
}

// ---------------------------------------------------------------- weekly report

const WEEK = 7 * DAY;
/** Monday 12 AM (IST) of the week that holds this time. */
const weekStartOf = (t: number) => {
  const day = istStart(istDay(t));
  return day - ((new Date(day + IST).getUTCDay() + 6) % 7) * DAY;
};

/** Last week's report, every Monday at 8 AM IST. */
async function weekly(c: Ctx) {
  const monday = weekStartOf(c.now - 8 * HOUR);
  const key = `weekly:${istDay(monday - WEEK)}`;
  if (!c.dry && check(await c.admin.from('telegram_outbox').select('key').eq('key', key)).length) return;
  await add(c, 'weekly', [{ key, kind: 'weekly', body: await weekReport(c, monday - WEEK, monday) }], false);
}

/** One week (or its first days) against the same days of the week before. */
async function weekReport(c: Ctx, a: number, b: number): Promise<string> {
  const soFar = b - a < WEEK;
  const spans = [[a, b], [a - WEEK, b - WEEK]];
  const pays = await listPayments(a - WEEK, b - 1000);
  const pro = await loadProBreakdown(c.admin, c.now);
  const within = (p: any, [x, y]: number[]) => p.created_at * 1000 >= x && p.created_at * 1000 < y;
  const [now, old] = await Promise.all(
    spans.map(async (span) => {
      const [x, y] = span.map((t) => new Date(t).toISOString());
      const count = (table: string) =>
        c.admin.from(table).select('*', { count: 'exact', head: true }).gte('created_at', x).lt('created_at', y).then((r: any) => (r.error ? null : (r.count as number)));
      const [signups, visits, practice, cancels, days] = await Promise.all([
        count('profiles'),
        count('site_visits'),
        count('user_attempts'),
        c.admin.from('telegram_outbox').select('key', { count: 'exact', head: true }).eq('kind', 'cancel').eq('skipped', false).gte('created_at', x).lt('created_at', y).then((r: any) => (r.error ? null : (r.count as number))),
        readAll(c.admin, 'user_activity_days', 'user_id', (q) => q.gte('day', istDay(span[0])).lte('day', istDay(span[1] - 1)).order('day').order('user_id')),
      ]);
      const sales = pays.filter((p) => paid(p) && within(p, span));
      const hand = directMoney(pro, span[0], span[1]);
      return {
        sales, hand, signups, visits, practice, cancels,
        earned: sales.reduce((n, p) => n + net(p), 0) + hand,
        failed: pays.filter((p) => p.status === 'failed' && within(p, span)).length,
        active: new Set(days.map((d) => d.user_id)).size,
      };
    })
  );
  const line = (label: string, x: number | null, y: number | null, f = (v: number) => v.toLocaleString('en-IN')) => {
    if (x === null) return null;
    if (y === null) return `${label}: ${f(x)}`;
    const change = !y ? '' : x === y ? ', same' : `, ${x > y ? '▲' : '▼'} ${Math.round((Math.abs(x - y) / y) * 100)}%`;
    return `${label}: ${f(x)} (was ${f(y)}${change})`;
  };
  const info = await describe(c.admin, now.sales);
  const names = await paymentSources(c.admin, now.sales, info);
  const sources = new Map<string, number>();
  for (const p of now.sales) sources.set(names.get(p.id)!, (sources.get(names.get(p.id)!) || 0) + net(p));

  // Cancellations are only known from the day this channel was connected.
  const started = c.state.started || 0;
  let reels: string[];
  try {
    const all: any[] = (await getJson(`${TRPILOT}/api/reels`)).reels || [];
    const views = (r: any) => Number(r.analytics?.views || 0);
    const posted = all.filter((r) => {
      const t = new Date(r.trialUploadedAt || 0).getTime();
      return t >= a && t < b;
    });
    const best = posted.sort((x, y) => views(y) - views(x))[0];
    reels = [
      `Trials posted, still on TR Pilot: ${posted.length}`,
      best && views(best)
        ? `Best: ${best.trialPermalink ? `<a href="${esc(best.trialPermalink)}">${esc(best.title)}</a>` : esc(best.title)}, ${views(best).toLocaleString('en-IN')} views${best.analytics?.skipRate != null ? `, ${best.analytics.skipRate}% skip` : ''}`
        : 'Best: no views yet',
    ];
    // Reels from the self-learning system (repo voxtoon-factory-, folder brain/), against every other trial of the week.
    const isBrain = (r: any) => r.source === 'brain' || String(r.fileName || '').startsWith('brain-');
    const brain = all.filter(isBrain);
    if (brain.length) {
      const avg = (l: any[]) => (l.length ? Math.round(l.reduce((n, r) => n + views(r), 0) / l.length).toLocaleString('en-IN') : '0');
      const mine = posted.filter(isBrain);
      const made = brain.filter((r) => new Date(r.createdAt || 0).getTime() >= a && new Date(r.createdAt || 0).getTime() < b).length;
      reels.push(
        made ? `🧠 Self-learning system: ${made} new reels made` : '🧠 Self-learning system: made no reel, it may have stopped',
        ...(mine.length ? [`Its trials: ${mine.length}, average ${avg(mine)} views (other trials: ${avg(posted.filter((r) => !isBrain(r)))})`] : [])
      );
    }
  } catch {
    reels = ['TR Pilot did not answer'];
  }
  return [
    `🗓 <b>${soFar ? 'This week so far' : 'Weekly report'}, ${dayTitle(istDay(a))} to ${dayTitle(istDay(b - 1))}</b>`,
    soFar ? 'Compared with the same days last week, up to this time' : 'Compared with the week before',
    '',
    '💰 <b>Money</b>',
    line('Earned', now.earned, old.earned, rs),
    line('Payments on the site', now.sales.length, old.sales.length),
    line('Failed payments', now.failed, old.failed),
    started >= b || now.cancels === null ? null : `${line('Autopay cancelled or paused', now.cancels, started > a - WEEK ? null : old.cancels)}${started > a ? ` (counted from ${dayTitle(istDay(started))})` : ''}`,
    '',
    ...byProduct(now.sales, info),
    now.hand ? `• Paid you directly: ${rs(now.hand)}` : null,
    '',
    '🧭 <b>Where buyers came from</b>',
    ...(sources.size ? Array.from(sources.entries()).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k, v]) => `• ${esc(k)}: ${rs(v)}`) : ['• No sales']),
    '',
    '👥 <b>People</b>',
    line('New signups', now.signups, old.signups),
    line('Active users', now.active, old.active),
    line('Page visits', now.visits, old.visits),
    line('Practice attempts', now.practice, old.practice),
    '',
    '🎬 <b>Reels</b>',
    ...reels,
  ].filter((l) => l !== null).join('\n');
}

// ---------------------------------------------------------------- sending

async function flush(admin: any, cfg: any) {
  // Too old to be useful (Telegram was unreachable or the bot was removed for days).
  await admin.from('telegram_outbox').update({ skipped: true, sent_at: new Date().toISOString() }).is('sent_at', null).not('kind', 'in', '(daily,weekly)').lt('created_at', new Date(Date.now() - 2 * DAY).toISOString());
  // Telegram allows 20 messages a minute in one channel.
  const rows = check(await admin.from('telegram_outbox').select('key, body, silent').is('sent_at', null).order('created_at').limit(60));
  let chatId = cfg.chat_id;
  let error: string | null = null;
  // Several waiting messages are joined, so a busy moment does not flood the channel.
  const groups: { keys: string[]; body: string; silent: boolean }[] = [];
  for (const r of rows) {
    const g = groups[groups.length - 1];
    if (rows.length > 6 && g && g.body.length + r.body.length < 3500) {
      g.keys.push(r.key);
      g.body += `\n\n${r.body}`;
      g.silent = g.silent && r.silent;
    } else groups.push({ keys: [r.key], body: r.body, silent: r.silent });
  }
  let sent = 0;
  for (const g of groups.slice(0, 15)) {
    try {
      try {
        await sendMessage(cfg.bot_token, chatId, g.body.slice(0, 4000), g.silent);
      } catch (e) {
        if (!(e instanceof TelegramError) || !e.migrateTo) throw e;
        chatId = e.migrateTo; // a group became a supergroup
        await admin.from('telegram_config').update({ chat_id: chatId }).eq('id', 1);
        await sendMessage(cfg.bot_token, chatId, g.body.slice(0, 4000), g.silent);
      }
    } catch (e: any) {
      // A message Telegram can't read must not block the ones behind it.
      if (e instanceof TelegramError && e.code === 400 && /parse|too long|empty/i.test(e.message)) {
        console.error('telegram: message refused', e.message);
        await admin.from('telegram_outbox').update({ skipped: true, sent_at: new Date().toISOString() }).in('key', g.keys);
        continue;
      }
      error = String(e?.message || e);
      break;
    }
    check(await admin.from('telegram_outbox').update({ sent_at: new Date().toISOString() }).in('key', g.keys).select('key'));
    sent += g.keys.length;
    await new Promise((r) => setTimeout(r, 1100));
  }
  return { sent, error };
}

// ---------------------------------------------------------------- keywords typed in the channel

const SHORT_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const dayTitle = (day: string) => new Date(istStart(day)).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' });
const byProduct = (sales: any[], info: Map<string, any>) => {
  const m = new Map<string, { n: number; amt: number }>();
  for (const p of sales) {
    const e = m.get(info.get(p.id)!.product) || { n: 0, amt: 0 };
    m.set(info.get(p.id)!.product, { n: e.n + 1, amt: e.amt + net(p) });
  }
  return Array.from(m.entries()).sort((x, y) => y[1].amt - x[1].amt).map(([k, v]) => `• ${esc(k)}: ${v.n} for ${rs(v.amt)}`);
};

async function earnings(c: Ctx, from: number, title: string, perDay: boolean) {
  const sales = (await listPayments(from)).filter(paid);
  const total = sales.reduce((n, p) => n + net(p), 0);
  const days: string[] = [];
  if (perDay) {
    for (let t = c.now; t >= from; t -= DAY) {
      const l = sales.filter((p) => istDay(p.created_at * 1000) === istDay(t));
      days.push(`${dayTitle(istDay(t))}: ${rs(l.reduce((n, p) => n + net(p), 0))} (${l.length})`);
    }
  }
  return [`💰 <b>${title}: ${rs(total)}</b>`, `${plural(sales.length, 'payment')} on the site`, '', ...byProduct(sales, await describe(c.admin, sales)), ...(days.length ? ['', ...days] : []), '', 'Money paid to you directly is only in "report".'].join('\n');
}

async function lastPayments(c: Ctx, want: (p: any) => boolean, icon: string, title: string, reason: boolean) {
  const all = (await listPayments(c.now - 7 * DAY)).filter(want).sort((a, b) => b.created_at - a.created_at);
  const list = all.slice(0, 12);
  const info = await describe(c.admin, list);
  const users = await people(c.admin, list.map((p) => info.get(p.id)!.userId));
  const lines = list.map((p) => {
    const d = info.get(p.id)!;
    const person = who(c.details, d.userId ? users.get(d.userId) : null, d.guide?.email || p.email, p.contact, d.guide?.name || notesOf(p).name);
    return `${icon} <b>${rs(p.amount / 100)}</b> ${esc(d.product)}\n${person}, ${istTime(p.created_at * 1000)}${reason ? `\n${esc(String(p.error_description || 'No reason given').slice(0, 120))}` : ''}`;
  });
  const todayCount = all.filter((p) => istDay(p.created_at * 1000) === istDay(c.now)).length;
  return [`<b>${title}</b>`, `Today: ${todayCount}. Last 7 days: ${all.length}`, ...lines].join('\n\n');
}

async function proNow(c: Ctx) {
  const pro = await loadProBreakdown(c.admin, c.now);
  const labels: [string, string][] = [['paid_autopay', '₹99 autopay (also cancelled ones whose month is running)'], ['paid_capsule', 'Capsule'], ['paid_once', 'One-time'], ['paid_lifetime', 'Lifetime'], ['paid_personal', 'Paid you directly'], ['free_no_expiry', 'Free, no expiry'], ['free_admin', 'Free, given by you'], ['free_referral', 'Free, referral']];
  const { data: fresh } = await c.admin.from('profiles').select('id, full_name, email, phone, pro_since').eq('is_pro', true).order('pro_since', { ascending: false, nullsFirst: false }).limit(8);
  return [`⭐ <b>Pro users now: ${pro.total}</b>`, `${pro.paid} paid, ${pro.free} free`, '', ...labels.map(([k, l]) => `• ${l}: ${(pro.counts as any)[k]}`), '', '<b>Newest</b>', ...(fresh || []).map((p: any) => `• ${who(c.details, p)}, ${istTime(new Date(p.pro_since).getTime())}`)].join('\n');
}

async function autopayNow(c: Ctx) {
  const rows = await loadAutopay(c.admin);
  const n = countAutopay(rows);
  const due = rows.filter((r) => r.next_charge && new Date(r.next_charge).getTime() < c.now + 7 * DAY);
  const days = new Map<string, number>();
  for (const d of due) {
    const day = istDay(new Date(d.next_charge!).getTime());
    days.set(day, (days.get(day) || 0) + 1);
  }
  return [
    `🔁 <b>Active autopay: ${n.renewing}</b>`,
    'Checked live with Razorpay, same as the website',
    n.failing ? `Of these, charge failing: ${n.failing}` : null,
    n.unchecked ? `⚠️ Razorpay did not answer for ${n.unchecked}, so our last saved status is used for them` : null,
    '',
    `Cancelled or paused, Pro still running: ${n.stopped}`,
    '',
    `<b>Charges in the next 7 days: ${due.length} (about ${rs(due.length * PRO_PRICE_INR)})</b>`,
    ...Array.from(days, ([d, x]) => `• ${dayTitle(d)}: ${x}`),
  ].filter((l) => l !== null).join('\n');
}

async function usersNow(c: Ctx) {
  const start = istStart(istDay(c.now));
  const n = (table: string, col: string, from?: number, to?: number) => {
    let q = c.admin.from(table).select('*', { count: 'exact', head: true });
    if (from) q = q.gte(col, new Date(from).toISOString());
    if (to) q = q.lt(col, new Date(to).toISOString());
    return q.then((r: any) => (r.error ? 0 : r.count ?? 0));
  };
  const [total, today, yesterday, week, active, visits, practice] = await Promise.all([
    n('profiles', 'created_at'), n('profiles', 'created_at', start), n('profiles', 'created_at', start - DAY, start), n('profiles', 'created_at', start - 6 * DAY),
    c.admin.from('user_activity_days').select('*', { count: 'exact', head: true }).eq('day', istDay(c.now)).then((r: any) => r.count ?? 0),
    n('site_visits', 'created_at', start), n('user_attempts', 'created_at', start),
  ]);
  const f = (x: number) => x.toLocaleString('en-IN');
  return [`👥 <b>Users: ${f(total)}</b>`, `New today: ${f(today)}`, `New yesterday: ${f(yesterday)}`, `New in 7 days: ${f(week)}`, '', `Active today: ${f(active)}`, `Page visits today: ${f(visits)}`, `Practice attempts today: ${f(practice)}`].join('\n');
}

async function reelsNow(best: boolean) {
  const j = await getJson(`${TRPILOT}/api/reels`);
  const reels: any[] = j.reels || [];
  const link = (r: any) => (r.trialPermalink ? `<a href="${esc(r.trialPermalink)}">${esc(r.title)}</a>` : esc(r.title));
  const stats = (r: any) => `${Number(r.analytics?.views || 0).toLocaleString('en-IN')} views${r.analytics?.skipRate != null ? `, ${r.analytics.skipRate}% skip` : ''}`;
  const live = reels.filter((r) => r.status === 'trial_live');
  const views = (r: any) => Number(r.analytics?.views || 0);
  if (best) return ['🏆 <b>Best reels by views</b>', '', ...reels.filter((r) => views(r)).sort((a, b) => views(b) - views(a)).slice(0, 10).map((r, i) => `${i + 1}. ${link(r)}\n${stats(r)}`)].join('\n');
  const waiting = reels.filter((r) => r.status === 'queued');
  const stuck = reels.filter((r) => /ing_|ing$/.test(r.status));
  const last = new Date(j.cronStatus?.lastRunAt || 0).getTime();
  return [`🎬 <b>Trial reels</b>`, `Live: ${live.length}`, `Waiting: ${waiting.length}`, `Uploaded in 24 hours: ${j.summary?.uploadedLast24h ?? '?'}`, stuck.length ? `Stuck on publishing: ${stuck.map((r) => esc(r.title)).join(', ')}` : null, last ? `Automatic run: ${istTime(last)}${c3h(last) ? ' ⚠️ stopped' : ''}` : null, '', '<b>Newest live trials</b>', ...live.sort((a, b) => String(b.trialUploadedAt).localeCompare(String(a.trialUploadedAt))).slice(0, 10).map((r) => `• ${link(r)}: ${stats(r)}`)].filter((l) => l !== null).join('\n');
}
const c3h = (t: number) => Date.now() - t > 3 * HOUR;

async function healthNow() {
  const h = await healthReport();
  const b = h.lastBackup;
  const stale = b?.status === 'running' && Date.now() - new Date(b.started_at).getTime() > 20 * 60_000;
  const bState = stale ? 'did not finish' : b?.status === 'ok' ? 'done' : esc(b?.status);
  return [h.problems.length ? '🟠 <b>Needs a look</b>' : '✅ <b>Everything is fine</b>', ...h.problems.map((p) => `• ${esc(p)}`), '', `Site answered ${h.uptime.beats24h ?? '?'} of ${h.uptime.expected24h} checks in 24 hours`, `Storage: ${h.storageGB ?? '?'} GB of 1 GB`, `Database: ${h.databaseMB ?? '?'} MB of 500 MB`, `AI checks used today: ${h.ai.callsToday ?? '?'}`, `Last backup: ${b ? `${bState}, ${istTime(new Date(b.finished_at || b.started_at).getTime())}` : 'none'}`].join('\n');
}

async function failuresNow(c: Ctx) {
  const rows = check(await c.admin.from('telegram_outbox').select('body, created_at').eq('kind', 'failure').eq('skipped', false).order('created_at', { ascending: false }).limit(8));
  return ['⚠️ <b>Latest failures</b>', ...(rows.length ? rows.map((r: any) => `${istTime(new Date(r.created_at).getTime())}\n${r.body}`) : ['None so far.'])].join('\n\n');
}

export const MENU = [
  '📋 <b>Type one of these words in the channel</b>',
  '',
  '<b>Money</b>',
  '<b>today</b> - earned so far today',
  '<b>yesterday</b> - yesterday\'s full report',
  '<b>week</b> - last 7 days, day by day',
  '<b>month</b> - this month so far',
  '<b>sales</b> - last 12 sales',
  '<b>source</b> - which link or DM keyword brought buyers',
  '<b>failed</b> - last failed payments and why',
  '<b>autopay</b> - active, cancelled and coming charges',
  '',
  '<b>People</b>',
  '<b>pro</b> - Pro users now and the newest ones',
  '<b>users</b> - signups and active users',
  '<b>collabs</b> - latest collaboration requests',
  '',
  '<b>Reels</b>',
  '<b>reels</b> - trial reels live and waiting',
  '<b>top</b> - best reels by views',
  '',
  '<b>Website</b>',
  '<b>health</b> - storage, backup, problems',
  '<b>errors</b> - latest failures of everything',
  '',
  '<b>report</b> - full report of today so far',
  '<b>weekly</b> - this week against last week',
  '<b>23 dec</b> - full report of any day',
  '<b>menu</b> - this list',
].join('\n');

const WORDS: Record<string, (c: Ctx) => Promise<string>> = {
  menu: async () => MENU,
  today: (c) => earnings(c, istStart(istDay(c.now)), 'Earned today', false),
  yesterday: (c) => dayReport(c, istDay(c.now - DAY)),
  week: (c) => earnings(c, istStart(istDay(c.now - 6 * DAY)), 'Last 7 days', true),
  month: (c) => earnings(c, istStart(`${istDay(c.now).slice(0, 7)}-01`), 'This month', false),
  sales: (c) => lastPayments(c, paid, '✅', 'Latest sales', false),
  failed: (c) => lastPayments(c, (p) => p.status === 'failed', '❌', 'Failed payments', true),
  autopay: autopayNow,
  pro: proNow,
  users: usersNow,
  reels: () => reelsNow(false),
  top: () => reelsNow(true),
  health: healthNow,
  errors: failuresNow,
  report: (c) => dayReport(c, istDay(c.now)),
  weekly: (c) => weekReport(c, weekStartOf(c.now), c.now),
  source: salesBySource,
  collabs: collabsNow,
};
const SAME: Record<string, string> = {
  collab: 'collabs', collaboration: 'collabs', collaborations: 'collabs', sources: 'source', 'sales by source': 'source', 'weekly report': 'weekly', 'this week': 'weekly',
  help: 'menu', keywords: 'menu', start: 'menu', commands: 'menu', earning: 'today', earnings: 'today', revenue: 'today', money: 'today', sale: 'sales', purchases: 'sales',
  fail: 'failed', failure: 'errors', failures: 'errors', error: 'errors', problems: 'health', status: 'health', backup: 'health', user: 'users', signups: 'users',
  reel: 'reels', trial: 'reels', trials: 'reels', best: 'top', subscriptions: 'autopay',
};

/** The keyword in a message, or null when the message is just a normal post. */
export function readKeyword(text: unknown, now = Date.now()): { word?: string; day?: string } | null {
  const t = String(text || '').trim().toLowerCase().replace(/^\//, '').replace(/@\w+$/, '').replace(/[.!?]+$/, '').replace(/\s+/g, ' ');
  const word = Object.prototype.hasOwnProperty.call(WORDS, t) ? t : Object.prototype.hasOwnProperty.call(SAME, t) ? SAME[t] : null;
  if (word) return { word };
  const m = t.match(/^(?:report )?(\d{1,2})(?:st|nd|rd|th)? ([a-z]{3})[a-z]*$/);
  const month = m ? SHORT_MONTHS.indexOf(m[2]) : -1;
  if (!m || month < 0) return null;
  const make = (year: number) => `${year}-${String(month + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const year = Number(istDay(now).slice(0, 4));
  const day = make(year) > istDay(now) ? make(year - 1) : make(year);
  const t0 = istStart(day);
  return Number.isNaN(t0) || istDay(t0) !== day ? null : { day };
}

/** The answer to one keyword as text, without sending it (for checking from /api/ops/telegram). */
export async function previewKeyword(text: string) {
  const ask = readKeyword(text);
  if (!ask) return null;
  const admin = createLiveAdminSupabase();
  const cfg = check(await admin.from('telegram_config').select('state').eq('id', 1).maybeSingle());
  const c: Ctx = { admin, now: Date.now(), state: cfg?.state || {}, details: false, dry: true, found: [], errors: [] };
  return ask.day ? dayReport(c, ask.day) : WORDS[ask.word!](c);
}

/** Answers a keyword in the connected channel or group. Messages from any other chat are ignored. */
export async function answerKeyword(update: any) {
  const post = update?.channel_post || update?.message;
  const ask = readKeyword(post?.text);
  if (!ask) return;
  const admin = createLiveAdminSupabase();
  const cfg = check(await admin.from('telegram_config').select('bot_token, chat_id, show_details, state').eq('id', 1).maybeSingle());
  if (!cfg?.bot_token || !cfg.chat_id || String(post.chat?.id) !== cfg.chat_id) return;
  const c: Ctx = { admin, now: Date.now(), state: cfg.state || {}, details: cfg.show_details, dry: true, found: [], errors: [] };
  let text: string;
  try {
    text = ask.day ? await dayReport(c, ask.day) : await WORDS[ask.word!](c);
  } catch (e: any) {
    console.error('telegram keyword', ask.word || ask.day, scrub(String(e?.error?.description || e?.message || e)));
    text = '⚠️ I could not get that just now. Please try again in a minute.';
  }
  // Cut at a line end, so no formatting tag is left open.
  if (text.length > 3900) text = `${text.slice(0, text.lastIndexOf('\n', 3850))}\n…`;
  await sendMessage(cfg.bot_token, cfg.chat_id, text, true);
}

/** Telegram sends this with every message, so nobody else can post to the webhook address. */
export const webhookSecret = (token: string) => crypto.createHash('sha256').update(`webhook:${token}`).digest('hex');

export async function listenForKeywords(token: string) {
  await tg(token, 'setWebhook', { url: `${SITE}/api/telegram`, secret_token: webhookSecret(token), allowed_updates: ['channel_post', 'message'], max_connections: 5 });
}

// ---------------------------------------------------------------- the run

const SOURCES: { name: string; label: string; every: number; run: (c: Ctx) => Promise<void> }[] = [
  { name: 'money', label: 'Razorpay', every: 0, run: money },
  { name: 'collabs', label: 'collaboration requests', every: 0, run: collabs },
  { name: 'database', label: 'subscriptions and Pro grants', every: 10 * MIN, run: database },
  // Each look wakes TR Pilot's free database for 5 minutes, and that has 400 hours a month.
  { name: 'trpilot', label: 'TR Pilot', every: 30 * MIN, run: trpilot },
  { name: 'stories', label: '3D story reels', every: 15 * MIN, run: stories },
  { name: 'github', label: 'GitHub', every: 10 * MIN, run: github },
  { name: 'health', label: 'website health', every: HOUR, run: health },
  { name: 'daily', label: 'daily report', every: 10 * MIN, run: daily },
  { name: 'weekly', label: 'weekly report', every: 10 * MIN, run: weekly },
];

/** Shows what a run would report right now, without saving or sending anything. */
export async function previewReports() {
  const admin = createLiveAdminSupabase();
  const c: Ctx = { admin, now: Date.now(), state: {}, details: false, dry: true, found: [], errors: [] };
  for (const s of SOURCES) {
    try {
      await s.run(c);
    } catch (e: any) {
      c.errors.push(`${s.name}: ${scrub(String(e?.error?.description || e?.message || e)).slice(0, 200)}`);
    }
  }
  const kinds: Record<string, number> = {};
  c.found.forEach((e) => (kinds[e.kind] = (kinds[e.kind] || 0) + 1));
  return { kinds, errors: c.errors, events: c.found.map((e) => `[${e.kind}] ${e.body}`) };
}

async function tick() {
  if (backupRunning()) return { status: 'waiting for the backup' }; // both at once is too much for 512 MB
  const admin = createLiveAdminSupabase();
  const cfg = check(await admin.from('telegram_config').select('*').eq('id', 1).maybeSingle());
  if (!cfg?.bot_token || !cfg.chat_id) return { status: 'not connected' };
  if (cfg.paused) return { status: 'paused' };
  const c: Ctx = { admin, now: Date.now(), state: cfg.state || {}, details: cfg.show_details, dry: false, found: [], errors: [] };
  c.state.started = c.state.started || c.now;
  const at = (c.state.at = c.state.at || {});
  const bad = (c.state.sourceErrors = c.state.sourceErrors || {});
  for (const s of SOURCES) {
    if (c.now - (at[s.name] || 0) < s.every - 30_000) continue;
    at[s.name] = c.now;
    try {
      await s.run(c);
      delete bad[s.label];
    } catch (e: any) {
      const msg = scrub(String(e?.error?.description || e?.message || e)).slice(0, 200);
      c.errors.push(`${s.name}: ${msg}`);
      const since = (bad[s.label] = bad[s.label] || c.now);
      // Short hiccups are normal; say it once when a source stays unreadable.
      if (c.now - since > 3 * HOUR) {
        await add(c, 'blind', [{ key: `blind:${s.name}:${since}`, kind: 'failure', body: `⚠️ <b>Cannot check ${esc(s.label)}</b>\nNo answer since ${istTime(since)}, so its events are missing here.\n${esc(msg)}` }], false).catch(() => {});
      }
    }
  }
  // Once a day, in case Telegram dropped the address the keywords are sent to.
  if (c.now - (at.keywords || 0) > DAY) {
    try {
      await listenForKeywords(cfg.bot_token);
      at.keywords = c.now;
    } catch (e: any) {
      c.errors.push(`keywords: ${String(e?.message || e)}`);
    }
  }
  const { sent, error } = await flush(admin, cfg);
  check(await admin.from('telegram_config').update({ state: c.state, last_tick_at: new Date().toISOString(), last_error: error || c.errors[0] || null }).eq('id', 1).select('id'));
  return { status: 'ok', sent, errors: c.errors, error };
}

let running: Promise<any> | null = null;
/** One run at a time; a call during a run gets that run's result. */
export function runReports() {
  if (!running) {
    running = tick()
      .catch((e) => {
        console.error('telegram reports', String(e?.message || e));
        return { status: 'failed', error: String(e?.message || e) };
      })
      .finally(() => {
        running = null;
      });
  }
  return running;
}

/** Called by the Razorpay webhook, so a sale shows within seconds. Never throws. */
export function reportSoon() {
  setTimeout(() => void runReports(), 6000);
}
