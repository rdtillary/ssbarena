import type { SupabaseClient } from '@supabase/supabase-js';

// Sends one Fast2SMS WhatsApp (or SMS) message when a Razorpay payment fails, so the buyer
// gets a nudge to retry. Settings (all server-side env vars):
//   FAST2SMS_API_KEY        required, from Fast2SMS > Dev API
//   FAST2SMS_WA_MESSAGE_ID  WhatsApp template's Message ID (Fast2SMS > WhatsApp Manager)
//   FAST2SMS_WA_PHONE_NUMBER_ID  WhatsApp phone number id; with the line above, sends WhatsApp
//   FAST2SMS_WA_MEDIA_URL   public image/PDF link if the template has a media header
//   FAST2SMS_ROUTE          'dlt' (DLT template, default when a template id is set) or 'q' (Quick SMS)
//   FAST2SMS_SENDER_ID      DLT sender id (6 letters), dlt route only
//   FAST2SMS_TEMPLATE_ID    DLT message/template id from Fast2SMS, dlt route only
//   FAST2SMS_VARS           template variables joined with |, e.g. "{name}|{amount}|{link}"
//   FAST2SMS_MESSAGE        text for the q route; same {placeholders}
//   FAILED_PAYMENT_LINK     link to put in {link}; default site /pricing
// Placeholders: {name} {amount} {product} {link}

const DEFAULT_MESSAGE =
  'Hi {name}, your SSB Arena payment of Rs {amount} did not go through. No money was taken. Retry here: {link}';

export function tenDigits(contact: unknown): string | null {
  const d = String(contact || '').replace(/\D/g, '');
  const n = d.length > 10 && d.startsWith('91') ? d.slice(-10) : d;
  return /^[6-9]\d{9}$/.test(n) ? n : null;
}

function productOf(notes: Record<string, unknown> | undefined): string {
  const p = String(notes?.product || notes?.plan || '');
  if (p.includes('guide')) return 'NDA 2 guide';
  if (p.startsWith('exam')) return 'test series';
  if (p.startsWith('pack')) return 'SSB pack';
  if (p === 'shop') return 'T-shirt';
  return 'Pro';
}

export async function sendFailedPaymentSms(admin: SupabaseClient, payment: any) {
  const key = process.env.FAST2SMS_API_KEY;
  if (!key || !payment?.id) return;
  const phone = tenDigits(payment.contact);
  if (!phone) return;

  // Once per payment, and at most once per phone every 6 hours (people retry a lot).
  const since = new Date(Date.now() - 6 * 3600 * 1000).toISOString();
  const { data: recent, error: recentErr } = await admin
    .from('failed_payment_sms')
    .select('payment_id')
    .or(`payment_id.eq.${payment.id},and(phone.eq.${phone},sent_at.gte.${since})`)
    .limit(1);
  if (!recentErr && recent && recent.length > 0) return;

  // Skip if this order already got paid by another attempt.
  if (payment.order_id) {
    const { data: paid } = await admin
      .from('payment_orders')
      .select('status')
      .eq('razorpay_order_id', payment.order_id)
      .maybeSingle();
    if (paid?.status === 'paid') return;
  }

  let name = String(payment.notes?.name || '').trim().split(/\s+/)[0] || '';
  const userId = payment.notes?.user_id;
  if (!name && userId) {
    const { data: prof } = await admin.from('profiles').select('full_name').eq('id', userId).maybeSingle();
    name = String((prof as any)?.full_name || '').trim().split(/\s+/)[0] || '';
  }
  const site = (process.env.NEXT_PUBLIC_SITE_URL || 'https://ssbarena.onrender.com').replace(/\/$/, '');
  const vals: Record<string, string> = {
    name: name || 'there',
    amount: String(Math.round(Number(payment.amount || 0) / 100)),
    product: productOf(payment.notes),
    link: payment.notes?.product === 'shop' ? `${site}/shop/bag` : process.env.FAILED_PAYMENT_LINK || `${site}/pricing`,
  };
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (_, k) => vals[k] ?? '');

  const waMessageId = process.env.FAST2SMS_WA_MESSAGE_ID;
  const waPhoneId = process.env.FAST2SMS_WA_PHONE_NUMBER_ID;
  const templateId = process.env.FAST2SMS_TEMPLATE_ID;

  let url = 'https://www.fast2sms.com/dev/bulkV2';
  let init: RequestInit;
  if (waMessageId && waPhoneId) {
    // WhatsApp template message (default when the WhatsApp ids are set).
    const q = new URLSearchParams({
      message_id: waMessageId,
      phone_number_id: waPhoneId,
      numbers: phone,
      udf1: String(payment.id),
    });
    if (process.env.FAST2SMS_VARS) q.set('variables_values', fill(process.env.FAST2SMS_VARS));
    if (process.env.FAST2SMS_WA_MEDIA_URL) q.set('media_url', process.env.FAST2SMS_WA_MEDIA_URL);
    url = `https://www.fast2sms.com/dev/whatsapp?${q}`;
    init = { method: 'GET', headers: { authorization: key } };
  } else {
    const route = process.env.FAST2SMS_ROUTE || (templateId ? 'dlt' : 'q');
    const body =
      route === 'dlt'
        ? {
            route: 'dlt',
            sender_id: process.env.FAST2SMS_SENDER_ID,
            message: templateId,
            variables_values: fill(process.env.FAST2SMS_VARS || '{name}|{amount}|{link}'),
            numbers: phone,
            flash: 0,
          }
        : { route: 'q', message: fill(process.env.FAST2SMS_MESSAGE || DEFAULT_MESSAGE), numbers: phone, flash: 0 };
    init = {
      method: 'POST',
      headers: { authorization: key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    };
  }

  let ok = false;
  let reply = '';
  try {
    const res = await fetch(url, init);
    reply = (await res.text()).slice(0, 500);
    ok = res.ok && !/"return"\s*:\s*false/.test(reply);
  } catch (e: any) {
    reply = String(e?.message || e).slice(0, 500);
  }
  if (!ok) console.error('fast2sms failed', reply);

  await admin.from('failed_payment_sms').insert({
    payment_id: payment.id,
    phone,
    user_id: userId || null,
    amount: payment.amount || null,
    ok,
    reply,
  });
}
