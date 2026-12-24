import { createAdminSupabase } from '@/lib/supabase/admin';
import { getRazorpay } from '@/lib/razorpay-sub';
import { getSeries } from '@/lib/exams';
import { NDA2_GUIDE_PRICE_INR, NDA2_GUIDE_PRODUCT } from '@/lib/nda2-guide';
import { PRO_PRICE_INR } from '@/lib/pricing';
import { loadProBreakdown, defaultPersonalAmount } from '@/lib/pro-breakdown';
import { backupRunning } from '@/lib/backup';
import { healthReport } from '@/lib/ops-report';
import { scrub } from '@/lib/ops';
import { esc, sendMessage, TelegramError } from '@/lib/telegram';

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
  commit?: string;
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
  return esc([first, mail && !junk ? `(${maskEmail(mail)})` : ''].filter(Boolean).join(' ') || 'Unknown buyer');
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
      const known = d.order || d.subPay || d.guide || d.batch;
      if (!seen.has(`pay:${p.id}`) && (known || age(p) > 4 * MIN)) {
        let renewal = false;
        if (d.subPay) {
          const { count } = await c.admin.from('subscription_payments').select('razorpay_payment_id', { count: 'exact', head: true })
            .eq('razorpay_subscription_id', d.subPay.razorpay_subscription_id).lt('created_at', d.subPay.created_at);
          renewal = Boolean(count);
        }
        let from = [notes.utm_source, notes.utm_campaign].filter(Boolean).join(' / ');
        if (!from && d.userId) {
          const { data: s } = await c.admin.from('signup_sources').select('utm_source, utm_campaign').eq('user_id', d.userId).maybeSingle();
          from = [s?.utm_source, s?.utm_campaign].filter(Boolean).join(' / ');
        }
        const day = istDay(p.created_at * 1000);
        const upTo = pays.filter((q) => paid(q) && istDay(q.created_at * 1000) === day && q.created_at <= p.created_at);
        const isPro = /^(Pro|Lifetime|Capsule)/.test(d.product);
        evs.push({
          key: `pay:${p.id}`, kind: 'sale',
          body: [
            `${renewal ? '🔁' : isPro ? '⭐' : '🛒'} <b>${renewal ? 'Autopay renewed' : isPro ? 'New Pro' : 'New purchase'}: ${rs(p.amount / 100)}</b>`,
            esc(d.product),
            person,
            from ? `From: ${esc(from)}` : '',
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
  const users = await people(c.admin, [...marks, ...(c.state.baselined?.database ? subs.slice(0, 300) : [])].map((r: any) => r.user_id));
  for (const m of marks) {
    evs.push({ key: `mark:${m.user_id}:${m.updated_at}`, kind: 'direct', body: `💵 <b>Paid you directly: ${rs(Number(m.amount_inr))}</b>\n${who(c.details, users.get(m.user_id))}` });
  }
  for (const s of subs) {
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
  await add(c, 'trpilot_alerts', alerts, false);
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
  c.state.commit = mine;
  const pushed = new Date(head.at).getTime();
  if (head.sha !== mine && c.now - pushed > 40 * MIN) {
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

async function daily(c: Ctx, day = istDay(c.now - DAY)) {
  const key = `daily:${day}`;
  if (!c.dry) {
    if (check(await c.admin.from('telegram_outbox').select('key').eq('key', key)).length) return;
  }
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

  // Money paid to rd directly, counted the same way as the Revenue page.
  const pro = await loadProBreakdown(c.admin, c.now);
  const direct = (start: number, end: number) => {
    let n = 0;
    const within = (t: number) => t >= start && t < end;
    for (const m of pro.marks as any[]) if (m.paid && within(new Date(m.paid_on ? `${m.paid_on}T12:00:00+05:30` : m.updated_at).getTime())) n += Number(m.amount_inr);
    pro.byUser.forEach((i) => {
      if (i.type === 'paid_personal' && !i.mark && i.since && within(new Date(i.since).getTime())) n += defaultPersonalAmount(i);
    });
    return n;
  };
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
    `📊 <b>Daily report, ${title}</b>`,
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
  const text = body.filter((l) => l !== null).join('\n');
  await add(c, 'daily', [{ key, kind: 'daily', body: text }], false);
}

// ---------------------------------------------------------------- sending

async function flush(admin: any, cfg: any) {
  // Too old to be useful (Telegram was unreachable or the bot was removed for days).
  await admin.from('telegram_outbox').update({ skipped: true, sent_at: new Date().toISOString() }).is('sent_at', null).neq('kind', 'daily').lt('created_at', new Date(Date.now() - 2 * DAY).toISOString());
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

const SOURCES: { name: string; label: string; every: number; run: (c: Ctx) => Promise<void> }[] = [
  { name: 'money', label: 'Razorpay', every: 0, run: money },
  { name: 'database', label: 'subscriptions and Pro grants', every: 10 * MIN, run: database },
  { name: 'trpilot', label: 'TR Pilot', every: 6 * MIN, run: trpilot },
  { name: 'github', label: 'GitHub', every: 10 * MIN, run: github },
  { name: 'health', label: 'website health', every: HOUR, run: health },
  { name: 'daily', label: 'daily report', every: 10 * MIN, run: daily },
];

/** Shows what a run would report right now, without saving or sending anything. */
export async function previewReports() {
  const admin = createAdminSupabase();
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
  const admin = createAdminSupabase();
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
