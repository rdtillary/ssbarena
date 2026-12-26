import crypto from 'crypto';
import { createLiveAdminSupabase } from '@/lib/supabase/admin';
import { getRazorpay } from '@/lib/razorpay-sub';
import { esc } from '@/lib/telegram';
import { SITE_URL } from '@/lib/seo-pages';
import { DEFAULT_DELIVERY_INR, SIZES, TEE_PRICE_INR, getTee, type CartLine, type Size } from '@/lib/shop';

/**
 * Shop orders: Razorpay takes the money, then the order is sent to Qikink, which prints and ships it.
 * Qikink has no webhooks, so shopTick() (started by the 2-minute /api/ops/telegram job) sends
 * anything still waiting and reads the delivery status.
 * Keys live in Render only: QIKINK_CLIENT_ID, QIKINK_CLIENT_SECRET.
 */

export const SHOP_PRODUCT = 'shop'; // Razorpay order notes.product

export type Mode = 'sandbox' | 'live';
export interface ShopSettings {
  open: boolean;
  mode: Mode;
  skus: Partial<Record<Size, string>>;
  delivery_inr: number;
}

export interface ShopOrder {
  order_no: string;
  user_id: string | null;
  status: 'created' | 'paid' | 'delivered' | 'cancelled' | 'refunded';
  items: CartLine[];
  subtotal_inr: number;
  delivery_inr: number;
  total_inr: number;
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  paid_at: string | null;
  qikink_state: 'waiting' | 'sending' | 'sent' | 'error' | null;
  qikink_order_id: string | null;
  qikink_status: string | null;
  qikink_error: string | null;
  qikink_attempts: number;
  courier: string | null;
  awb: string | null;
  tracking_link: string | null;
  help_message: string | null;
  created_at: string;
  updated_at: string;
}

const MIN = 60_000;
const MAX_AUTO_TRIES = 5;

// ---------------------------------------------------------------- settings

/** Null when the shop tables are not in the database yet. */
export async function loadSettings(admin: any = createLiveAdminSupabase()): Promise<ShopSettings | null> {
  const { data, error } = await admin.from('shop_settings').select('open, mode, skus, delivery_inr').eq('id', 1).maybeSingle();
  if (error || !data) return null;
  return {
    open: Boolean(data.open),
    mode: data.mode === 'live' ? 'live' : 'sandbox',
    skus: data.skus || {},
    delivery_inr: Number(data.delivery_inr ?? DEFAULT_DELIVERY_INR),
  };
}

export const keysSet = () => ({
  qikink: Boolean(process.env.QIKINK_CLIENT_ID && process.env.QIKINK_CLIENT_SECRET),
  razorpay: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
  webhook: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
});

export const skusSet = (s: ShopSettings) => SIZES.every((z) => s.skus[z]?.trim());

/** Enough to take orders. Until isReady they wait here as paid, and the background job sends them once Qikink is live. */
export const canSell = (s: ShopSettings | null): s is ShopSettings => Boolean(s && keysSet().razorpay && skusSet(s));

/** Everything a paid order needs to really reach the printer. */
export function isReady(s: ShopSettings | null): s is ShopSettings {
  const k = keysSet();
  return Boolean(s && k.qikink && k.razorpay && s.mode === 'live' && skusSet(s));
}

// ---------------------------------------------------------------- order numbers and links

/** Qikink allows 15 characters: a-z, 0-9 and _. No look-alike letters, so it can be read out. */
export function newOrderNo() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  return 'ssb' + Array.from(crypto.randomBytes(9), (b) => abc[b % abc.length]).join('');
}

/** Lets the buyer open their order without signing in. */
export function orderKey(orderNo: string) {
  return crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '').update(`shop:${orderNo}`).digest('hex').slice(0, 32);
}

export function orderKeyOk(orderNo: string, given: string | null) {
  if (!process.env.RAZORPAY_KEY_SECRET) return false;
  const a = Buffer.from(orderKey(orderNo));
  const b = Buffer.from(String(given || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const itemsText = (items: CartLine[]) => items.map((i) => `${i.qty} x ${getTee(i.slug)?.name || i.slug} (${i.size})`).join(', ');

// ---------------------------------------------------------------- Telegram

async function alert(admin: any, key: string, title: string, lines: string[]) {
  const body = [`👕 <b>${esc(title)}</b>`, ...lines.map(esc)].join('\n');
  await admin.from('telegram_outbox').upsert({ key: `shop:${key}`, kind: 'failure', body }, { onConflict: 'key', ignoreDuplicates: true });
}

export const alertGift = (admin: any, o: ShopOrder) =>
  alert(admin, `gift:${o.order_no}`, 'Free Lifetime T-shirt claimed', [`Order ${o.order_no.toUpperCase()}`, itemsText(o.items), `Printing and delivery come from your Qikink credits. See ${SITE_URL}/admin/shop`]);

export const alertReview = (admin: any, o: ShopOrder, stars: number, body: string) =>
  alert(admin, `review:${o.order_no}`, `New T-shirt review: ${stars} out of 5`, [`Order ${o.order_no.toUpperCase()}`, ...(body ? [body] : []), `See it on ${SITE_URL}/shop`]);

export const alertHelp = (admin: any, o: ShopOrder, message: string) =>
  alert(admin, `help:${o.order_no}:${Date.now()}`, 'T-shirt buyer needs help', [`Order ${o.order_no.toUpperCase()}`, message.slice(0, 500), `Reply from ${SITE_URL}/admin/shop`]);

// ---------------------------------------------------------------- Qikink

const host = (mode: Mode) => (mode === 'live' ? 'https://api.qikink.com' : 'https://sandbox.qikink.com');
let token: { mode: Mode; value: string; until: number } | null = null;

async function qikinkToken(mode: Mode, fresh = false) {
  if (!fresh && token?.mode === mode && token.until > Date.now()) return token.value;
  const res = await fetch(`${host(mode)}/api/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ClientId: process.env.QIKINK_CLIENT_ID || '', client_secret: process.env.QIKINK_CLIENT_SECRET || '' }).toString(),
    cache: 'no-store',
    signal: AbortSignal.timeout(20_000),
  });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || !j.Accesstoken) {
    throw new Error(`Qikink did not accept the keys for ${mode} mode (${j.error || j.message || res.status})`);
  }
  token = { mode, value: j.Accesstoken, until: Date.now() + Math.max(60, Number(j.expires_in || 3600) - 300) * 1000 };
  return token.value;
}

async function qikink(mode: Mode, path: string, body?: unknown) {
  for (let i = 0; ; i++) {
    const access = await qikinkToken(mode, i > 0);
    const res = await fetch(`${host(mode)}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { ClientId: process.env.QIKINK_CLIENT_ID || '', Accesstoken: access, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    });
    if (res.status === 401 && i === 0) continue; // the token ran out: get a new one, once
    const j: any = await res.json().catch(() => null);
    if (!res.ok || !j || j.error || j.success === false) {
      throw new Error(String(j?.error || j?.message || `Qikink answered ${res.status}`).slice(0, 300));
    }
    return j;
  }
}

const absolute = (path: string) => `${SITE_URL}${path}`;

function orderBody(o: Pick<ShopOrder, 'order_no' | 'items' | 'total_inr' | 'name' | 'phone' | 'email' | 'address' | 'city' | 'state' | 'pincode'>, s: ShopSettings) {
  const [first, ...rest] = o.name.split(' ');
  return {
    order_number: o.order_no,
    qikink_shipping: '1',
    gateway: 'Prepaid',
    total_order_value: String(o.total_inr),
    line_items: o.items.map((l) => {
      const tee = getTee(l.slug)!;
      return {
        search_from_my_products: 0,
        print_type_id: '17', // DTF
        quantity: String(l.qty),
        price: String(TEE_PRICE_INR),
        sku: s.skus[l.size]!.trim(),
        designs: [
          {
            design_code: tee.print.designCode,
            width_inches: String(tee.print.widthIn),
            height_inches: String(tee.print.heightIn),
            placement_sku: 'fr',
            design_link: absolute(`/media/shop/print/${tee.slug}-v1.png`),
            mockup_link: absolute(`/media/shop/print/${tee.slug}-mockup-v2.jpg`),
          },
        ],
      };
    }),
    shipping_address: {
      first_name: first,
      last_name: rest.join(' ') || '.',
      address1: o.address,
      phone: o.phone,
      email: o.email,
      city: o.city,
      zip: o.pincode,
      province: o.state,
      country_code: 'IN',
    },
  };
}

async function findAtQikink(mode: Mode, orderNo: string) {
  const j = await qikink(mode, `/api/order/list?order_reference_no=${encodeURIComponent(orderNo)}`);
  return (j.data || []).find((d: any) => String(d.number || '').toLowerCase().endsWith(orderNo)) || null;
}

/** Sends one paid order to Qikink. Safe to call twice: only one caller gets the row. */
export async function sendToQikink(admin: any, orderNo: string): Promise<void> {
  const settings = await loadSettings(admin);
  if (!isReady(settings)) return; // stays "waiting"; the tick sends it once Qikink is connected
  const { data: rows } = await admin
    .from('shop_orders')
    .update({ qikink_state: 'sending', updated_at: new Date().toISOString() })
    .eq('order_no', orderNo)
    .eq('status', 'paid')
    .in('qikink_state', ['waiting', 'error'])
    .select('*');
  const o: ShopOrder | undefined = rows?.[0];
  if (!o) return;
  const save = async (patch: Record<string, unknown>) => {
    const { error } = await admin.from('shop_orders').update({ ...patch, updated_at: new Date().toISOString() }).eq('order_no', orderNo);
    if (error) throw new Error(error.message);
  };
  const attempts = o.qikink_attempts + 1;
  let sentId: string | null = null;
  try {
    // An earlier try may have reached Qikink even though we never heard back.
    const already = o.qikink_attempts > 0 ? await findAtQikink(settings.mode, orderNo) : null;
    await save({ qikink_attempts: attempts });
    sentId = already ? String(already.order_id) : String((await qikink(settings.mode, '/api/order/create', orderBody(o, settings))).order_id);
    await save({ qikink_state: 'sent', qikink_order_id: sentId, qikink_error: null });
  } catch (e: any) {
    if (sentId) {
      // Qikink has it; the next try finds it there and only saves the number.
      console.error('Shop order sent but not saved', orderNo, e?.message);
      return;
    }
    const msg = String(e?.message || e).slice(0, 300);
    console.error('Qikink order failed', orderNo, msg);
    await save({ qikink_state: 'error', qikink_error: msg, qikink_attempts: attempts }).catch(() => {});
    await alert(admin, `send:${orderNo}:${attempts >= MAX_AUTO_TRIES ? 'last' : 'first'}`, 'T-shirt order did not reach Qikink', [
      `Order ${orderNo.toUpperCase()}, already paid`,
      msg,
      attempts >= MAX_AUTO_TRIES ? `Stopped trying. Fix it, then press Send again on ${SITE_URL}/admin/shop` : 'The site will keep trying by itself.',
    ]);
  }
}

/** Keys and SKU check from the admin page. In sandbox mode it also places a practice order (nothing is printed). */
export async function testQikink(s: ShopSettings) {
  await qikinkToken(s.mode, true);
  if (s.mode === 'live') return 'Qikink accepted the live keys.';
  const j = await qikink('sandbox', '/api/order/create', orderBody({
    order_no: newOrderNo(), items: [{ slug: 'arjun-tank', size: 'M', qty: 1 }], total_inr: TEE_PRICE_INR,
    name: 'Test Order', phone: '9876543210', email: 'test@example.com', address: '1 Test Street, practice order', city: 'Prayagraj', state: 'Uttar Pradesh', pincode: '211001',
  }, s));
  return `Practice order placed in Qikink's sandbox (number ${j.order_id}). Nothing is printed.`;
}

// ---------------------------------------------------------------- payment

/** Marks an order paid (once) and sends it to print. Called by checkout, the webhook and the tick. */
export async function markPaid(admin: any, razorpayOrderId: string, paymentId: string): Promise<ShopOrder | null> {
  const now = new Date().toISOString();
  const { error } = await admin
    .from('shop_orders')
    .update({ status: 'paid', razorpay_payment_id: paymentId, paid_at: now, qikink_state: 'waiting', updated_at: now })
    .eq('razorpay_order_id', razorpayOrderId)
    .eq('status', 'created');
  if (error) throw new Error(error.message);
  const { data, error: readError } = await admin.from('shop_orders').select('*').eq('razorpay_order_id', razorpayOrderId).maybeSingle();
  if (readError) throw new Error(readError.message);
  return data;
}

// ---------------------------------------------------------------- background job

const NEEDS_EYES = /on hold|out of stock|live-oos|cancelled|rto|returned|refused|unavailable|incorrect|exception|lost|misrouted|maximum attempts|not attempted|closed/i;

async function readStatuses(admin: any, mode: Mode) {
  const { data } = await admin
    .from('shop_orders')
    .select('*')
    .eq('status', 'paid')
    .eq('qikink_state', 'sent')
    .order('checked_at', { ascending: true, nullsFirst: true })
    .limit(10); // Qikink's page size
  const orders: ShopOrder[] = data || [];
  if (!orders.length) return;
  const j = await qikink(mode, `/api/order/list?ids=${orders.map((o) => o.qikink_order_id).join(',')}`);
  const byId = new Map<string, any>((j.data || []).map((d: any) => [String(d.order_id), d]));
  const now = new Date().toISOString();
  for (const o of orders) {
    const q = byId.get(String(o.qikink_order_id));
    const status = q?.status ? String(q.status).slice(0, 60) : o.qikink_status;
    const link = String(q?.shipping?.tracking_link || '');
    await admin
      .from('shop_orders')
      .update({
        checked_at: now,
        ...(q
          ? {
              qikink_status: status,
              courier: q.shipping?.courier_provider_name?.trim() || o.courier,
              awb: q.shipping?.awb ? String(q.shipping.awb) : o.awb,
              tracking_link: /^https:\/\//.test(link) ? link : o.tracking_link,
              ...(/^delivered$/i.test(status || '') ? { status: 'delivered' } : {}),
            }
          : {}),
      })
      .eq('order_no', o.order_no);
    if (status && status !== o.qikink_status && NEEDS_EYES.test(status)) {
      await alert(admin, `status:${o.order_no}:${status}`, `T-shirt order: ${status}`, [`Order ${o.order_no.toUpperCase()}`, 'Check it in the Qikink dashboard. On Hold usually means low Qikink credits.']);
    }
  }
}

/** Buyers who paid but closed the page before we heard, when the webhook did not arrive either. */
async function findMissedPayments(admin: any) {
  const { data } = await admin
    .from('shop_orders')
    .select('order_no, razorpay_order_id')
    .eq('status', 'created')
    .gt('total_inr', 0) // free shirts have no payment to look for
    .gt('created_at', new Date(Date.now() - 120 * MIN).toISOString())
    .lt('created_at', new Date(Date.now() - 5 * MIN).toISOString())
    .limit(20);
  for (const o of data || []) {
    const pays: any = await getRazorpay().orders.fetchPayments(o.razorpay_order_id);
    const hit = (pays?.items || []).find((p: any) => p.status === 'captured');
    if (hit) await markPaid(admin, o.razorpay_order_id, hit.id);
  }
}

let lastTick = 0;
let ticking = false;

export async function shopTick() {
  if (ticking || Date.now() - lastTick < 10 * MIN) return;
  ticking = true;
  lastTick = Date.now();
  try {
    const admin = createLiveAdminSupabase();
    const settings = await loadSettings(admin);
    if (!settings) return;
    await findMissedPayments(admin).catch((e) => console.error('Shop payment check failed', e?.error?.description || e?.message));
    if (!isReady(settings)) return;
    // A try that never finished (the server restarted): look for it at Qikink and carry on.
    await admin.from('shop_orders').update({ qikink_state: 'error', qikink_attempts: 1 })
      .eq('qikink_state', 'sending').lt('updated_at', new Date(Date.now() - 10 * MIN).toISOString());
    const { data: waiting } = await admin.from('shop_orders').select('order_no').eq('status', 'paid')
      .in('qikink_state', ['waiting', 'error']).lt('qikink_attempts', MAX_AUTO_TRIES).order('paid_at').limit(10);
    for (const w of waiting || []) await sendToQikink(admin, w.order_no);
    await readStatuses(admin, settings.mode);
    // Addresses from checkouts that were never paid are not kept.
    await admin.from('shop_orders').delete().eq('status', 'created').gt('total_inr', 0).lt('created_at', new Date(Date.now() - 30 * 24 * 60 * MIN).toISOString());
  } catch (e: any) {
    console.error('Shop job failed', e?.message || e);
  } finally {
    ticking = false;
  }
}
