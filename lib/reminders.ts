import { createLiveAdminSupabase } from '@/lib/supabase/admin';
import { getRazorpay } from '@/lib/razorpay-sub';
import { getSeries, seriesOpen } from '@/lib/exams';
import { ownsSeries } from '@/lib/exam-server';
import { tenDigits } from '@/lib/failed-payment-sms';

/**
 * WhatsApp reminders through Fast2SMS, each sent once (table reminders_sent, key = what it was for).
 * Started by the 2-minute /api/ops/telegram job; works every 30 minutes between 10 AM and 8 PM IST.
 * A reminder is off until its approved template's Message ID is set on the server:
 *   FAST2SMS_RENEWAL_MESSAGE_ID  {{1}} name, {{2}} renewal date, {{3}} what they practised, {{4}} link
 *   FAST2SMS_CAPSULE_MESSAGE_ID  {{1}} name, {{2}} capsule, {{3}} link
 * Both also need FAST2SMS_API_KEY and FAST2SMS_WA_PHONE_NUMBER_ID (already used for failed payments).
 */
const HOUR = 3600_000;
const DAY = 24 * HOUR;
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://ssbarena.onrender.com').replace(/\/$/, '');

let busy = false;
let last = 0;

export async function reminderTick() {
  const renewal = process.env.FAST2SMS_RENEWAL_MESSAGE_ID;
  const capsule = process.env.FAST2SMS_CAPSULE_MESSAGE_ID;
  if (!process.env.FAST2SMS_API_KEY || !process.env.FAST2SMS_WA_PHONE_NUMBER_ID || !(renewal || capsule)) return;
  const hour = new Date(Date.now() + 5.5 * HOUR).getUTCHours();
  if (busy || Date.now() - last < 30 * 60_000 || hour < 10 || hour >= 20) return;
  busy = true;
  last = Date.now();
  const admin = createLiveAdminSupabase();
  try {
    if (renewal) await renewals(admin, renewal);
  } catch (e: any) {
    console.error('Renewal reminders failed', e?.error?.description || e?.message || e);
  }
  try {
    if (capsule) await capsules(admin, capsule);
  } catch (e: any) {
    console.error('Capsule reminders failed', e?.error?.description || e?.message || e);
  }
  busy = false;
}

/** Autopay that charges again in 2 to 3 days. */
async function renewals(admin: any, messageId: string) {
  const now = Date.now();
  const { data: subs, error } = await admin
    .from('subscriptions')
    .select('user_id, razorpay_subscription_id, current_end')
    .in('status', ['active', 'authenticated'])
    .gt('current_end', new Date(now + 2 * DAY).toISOString())
    .lte('current_end', new Date(now + 3 * DAY).toISOString());
  if (error) throw error;
  for (const s of subs || []) {
    const key = `renewal:${s.razorpay_subscription_id}:${s.current_end.slice(0, 10)}`;
    if (await alreadySent(admin, key)) continue;
    // Someone who stopped autopay in their UPI app must not be told that it renews.
    const live: any = await getRazorpay().subscriptions.fetch(s.razorpay_subscription_id);
    if (!['active', 'authenticated'].includes(live?.status)) continue;
    const phone = await phoneOf(admin, s.user_id, s.razorpay_subscription_id);
    if (!phone) continue;
    const date = new Date(s.current_end).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
    const done = await practised(admin, s.user_id, new Date(new Date(s.current_end).getTime() - 30 * DAY).toISOString());
    await send(admin, key, s.user_id, messageId, phone, [await nameOf(admin, s.user_id), date, done, SITE]);
  }
}

/** A capsule checkout opened 3 to 48 hours ago and not paid. One reminder per person, ever. */
async function capsules(admin: any, messageId: string) {
  const now = Date.now();
  const { data: orders, error } = await admin
    .from('payment_orders')
    .select('user_id, plan')
    .eq('status', 'created')
    .like('plan', 'exam:%')
    .gte('created_at', new Date(now - 2 * DAY).toISOString())
    .lte('created_at', new Date(now - 3 * HOUR).toISOString())
    .order('created_at', { ascending: false });
  if (error) throw error;
  const seen = new Set<string>();
  for (const o of orders || []) {
    if (!o.user_id || seen.has(o.user_id)) continue;
    seen.add(o.user_id);
    const key = `capsule:${o.user_id}`;
    const series = getSeries(String(o.plan).slice('exam:'.length));
    if (!series || !seriesOpen(series) || (await alreadySent(admin, key))) continue;
    if (await ownsSeries(admin, o.user_id, series.id)) continue;
    const phone = await phoneOf(admin, o.user_id);
    if (!phone) continue;
    await send(admin, key, o.user_id, messageId, phone, [await nameOf(admin, o.user_id), series.short, `${SITE}/exams/${series.id}`]);
  }
}

async function alreadySent(admin: any, key: string) {
  const { data, error } = await admin.from('reminders_sent').select('key').eq('key', key).maybeSingle();
  if (error) throw error; // without the list of sent ones, send nothing
  return Boolean(data);
}

async function nameOf(admin: any, userId: string) {
  const { data } = await admin.from('profiles').select('full_name').eq('id', userId).maybeSingle();
  return String(data?.full_name || '').trim().split(/\s+/)[0] || 'there';
}

/** The number on the profile, else the one they paid with. */
async function phoneOf(admin: any, userId: string, subscriptionId?: string) {
  const { data: p } = await admin.from('profiles').select('phone').eq('id', userId).maybeSingle();
  const own = tenDigits(p?.phone);
  if (own || !subscriptionId) return own;
  const { data: pay } = await admin
    .from('subscription_payments')
    .select('razorpay_payment_id')
    .eq('razorpay_subscription_id', subscriptionId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!pay) return null;
  const payment: any = await getRazorpay().payments.fetch(pay.razorpay_payment_id);
  return tenDigits(payment?.contact);
}

/** "3 PPDT, 2 OIR, 1 exam test" since a date. */
async function practised(admin: any, userId: string, since: string) {
  const [drills, exams, talks] = await Promise.all([
    admin.from('user_attempts').select('attempt_type').eq('user_id', userId).gte('created_at', since),
    admin.from('mock_attempts').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('submitted_at', since),
    admin.from('lecturette_attempts').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', since),
  ]);
  const n = new Map<string, number>();
  for (const d of drills.data || []) n.set(d.attempt_type, (n.get(d.attempt_type) || 0) + 1);
  if (talks.count) n.set('Lecturette', talks.count);
  if (exams.count) n.set(exams.count === 1 ? 'exam test' : 'exam tests', exams.count);
  const top = Array.from(n).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return top.length ? top.map(([type, c]) => `${c} ${type}`).join(', ') : 'no tests yet';
}

async function send(admin: any, key: string, userId: string, messageId: string, phone: string, values: string[]) {
  // Written down before sending, so a crash in between can only lose a reminder, never repeat one.
  const { error } = await admin.from('reminders_sent').insert({ key, user_id: userId });
  if (error) return;
  const q = new URLSearchParams({
    message_id: messageId,
    phone_number_id: process.env.FAST2SMS_WA_PHONE_NUMBER_ID!,
    numbers: phone,
    variables_values: values.map((v) => v.replace(/\|/g, ' ')).join('|'),
  });
  let ok = false;
  let reply = '';
  try {
    const res = await fetch(`https://www.fast2sms.com/dev/whatsapp?${q}`, {
      headers: { authorization: process.env.FAST2SMS_API_KEY! },
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
    reply = (await res.text()).slice(0, 300);
    ok = res.ok && !/"return"\s*:\s*false/.test(reply);
  } catch (e: any) {
    reply = String(e?.message || e).slice(0, 300);
  }
  if (!ok) console.error('Reminder not sent', key.split(':')[0], reply);
  await admin.from('reminders_sent').update({ ok, reply }).eq('key', key);
}
