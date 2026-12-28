// The T-shirt shop: products, sizes and delivery maths. Safe to import in the browser.
// The server (lib/shop-server.ts) always works the price out again from this file.

/**
 * The whole store in one switch. Off since 28 Dec 2026: no tab, banners, free T-shirt offer or policy text,
 * /shop goes to home and nothing can be ordered. Orders and /admin/shop stay. Set to true to bring it all back
 * (first move GIFT_START in lib/shop-gift.ts, or Lifetime buyers from the time in between get a free shirt too).
 */
export const SHOP_LIVE: boolean = false;

export const TEE_PRICE_INR = 499;
export const MAX_PER_ORDER = 10;

export const SIZES = ['S', 'M', 'L', 'XL', '2XL'] as const;
export type Size = (typeof SIZES)[number];

/** Qikink's own size chart for the Standard Crew tee (US21), in inches. */
export const SIZE_CHART: Record<Size, { chest: number; length: number }> = {
  S: { chest: 38, length: 26 },
  M: { chest: 40, length: 27 },
  L: { chest: 42, length: 28 },
  XL: { chest: 44, length: 29 },
  '2XL': { chest: 46, length: 30 },
};

export interface TeeProduct {
  slug: string;
  name: string;
  kind: 'Army' | 'Air Force' | 'Navy';
  line: string;
  story: string;
  /** Print file: /media/shop/print/<slug>-v1.png. Raise the version when the art changes. */
  print: { widthIn: number; heightIn: number; designCode: string };
}

const inches = (mm: number) => Math.round((mm / 25.4) * 100) / 100;

export const TEES: TeeProduct[] = [
  {
    slug: 'tiger-hill-5062',
    name: 'Tiger Hill 5062',
    kind: 'Army',
    line: 'The hill, drawn from real height data',
    story:
      'Every line is a real contour of Tiger Hill, Dras, traced from satellite height data. The orange dot marks the summit at 5,062 metres, with its coordinates below.',
    print: { widthIn: inches(210), heightIn: inches(259), designCode: 'ssb_5062_v1' },
  },
  {
    slug: 'arjun-tank',
    name: 'Arjun',
    kind: 'Army',
    line: 'Main battle tank, side view',
    story:
      'The Arjun, side on: seven road wheels, every track link, riveted side armour, smoke launchers and the roof machine gun. Below it, the words Seva Parmo Dharma: service is the highest duty.',
    print: { widthIn: inches(208), heightIn: inches(82), designCode: 'ssb_arjun_v1' },
  },
  {
    slug: 'touch-the-sky',
    name: 'Touch the Sky',
    kind: 'Air Force',
    line: 'Twin-engine fighter, top view',
    story:
      'A twin-engine fighter seen from above, with canards, panel lines, missiles on the wings and both afterburners lit in orange.',
    print: { widthIn: inches(115), heightIn: inches(186.7), designCode: 'ssb_fighter_v1' },
  },
  {
    slug: 'vikrant',
    name: 'Vikrant',
    kind: 'Navy',
    line: 'Aircraft carrier, side view',
    story:
      'The aircraft carrier Vikrant from the side, ski-jump and island included, with one jet leaving the deck in orange. Below it, the words Sham No Varunah: may the lord of the ocean be kind to us.',
    print: { widthIn: inches(208), heightIn: inches(66), designCode: 'ssb_vikrant_v1' },
  },
];

export const getTee = (slug: string) => TEES.find((t) => t.slug === slug);

export const TEE_VIEWS = ['model', 'front', 'close', 'folded', 'art'] as const;
/** Raise a view's number when its pictures change, so browsers fetch the new ones. */
const VIEW_VERSION: Record<(typeof TEE_VIEWS)[number], number> = { model: 2, front: 2, close: 1, folded: 1, art: 2 };
export const teeImage = (slug: string, view: (typeof TEE_VIEWS)[number], small = false) =>
  `/media/shop/${slug}-${view}${small ? '-s' : ''}-v${VIEW_VERSION[view]}.webp`;
export const VIEW_ALT: Record<(typeof TEE_VIEWS)[number], string> = {
  model: 'worn by a model',
  front: 'on a hanger',
  close: 'close-up of the print',
  folded: 'folded T-shirt',
  art: 'the artwork',
};

export interface CartLine {
  slug: string;
  size: Size;
  qty: number;
}

/** Keeps only real products and sizes, joins repeats, and caps quantities. */
export function cleanLines(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return [];
  const m = new Map<string, CartLine>();
  for (const r of raw.slice(0, 50)) {
    const qty = Math.floor(Number(r?.qty));
    if (!getTee(String(r?.slug)) || !SIZES.includes(r?.size) || !(qty > 0)) continue;
    const key = `${r.slug}:${r.size}`;
    m.set(key, { slug: r.slug, size: r.size, qty: Math.min(MAX_PER_ORDER, (m.get(key)?.qty || 0) + qty) });
  }
  return Array.from(m.values());
}

export const countLines = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty, 0);

/** Qikink charges delivery per 500 g. A tee is about 240 g (2XL a little more). */
export const DEFAULT_DELIVERY_INR = 50;
const grams = (size: Size) => (size === '2XL' ? 260 : 240);

/**
 * The charge per 500 g varies a little between buyers. Each device gets one rate and keeps it,
 * so a buyer sees one fixed price from the bag to the payment.
 */
export const DELIVERY_RATE = { min: 47, max: 55 };
export const isDeliveryRate = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= DELIVERY_RATE.min && (n as number) <= DELIVERY_RATE.max;
export const pickDeliveryRate = () => DELIVERY_RATE.min + Math.floor(Math.random() * (DELIVERY_RATE.max - DELIVERY_RATE.min + 1));

export function deliveryInr(lines: CartLine[], per500g: number) {
  const weight = lines.reduce((n, l) => n + grams(l.size) * l.qty, 0);
  return Math.ceil(weight / 500) * per500g;
}

export const subtotalInr = (lines: CartLine[]) => countLines(lines) * TEE_PRICE_INR;

/** What we promise buyers, in days from the order: printing and courier together. */
export const DELIVERY_DAYS = { min: 5, max: 7 };
export const DELIVERY_TEXT = `Delivery in ${DELIVERY_DAYS.min}-${DELIVERY_DAYS.max} days`;

/** Orders taken before Qikink is live are printed from this day on. */
const FIRST_PRINT_DAY = new Date('2026-12-31T12:00:00+05:30');
export const printStart = (now: Date, printing: boolean) =>
  printing ? now : new Date(Math.max(FIRST_PRINT_DAY.getTime(), now.getTime() + 2 * 86_400_000));

/** The dates an order placed at `from` should arrive between, e.g. "31 Dec - 2 Jan". */
export function deliveryDates(from: Date) {
  const day = (n: number) =>
    new Date(from.getTime() + n * 86_400_000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  return `${day(DELIVERY_DAYS.min)} - ${day(DELIVERY_DAYS.max)}`;
}

export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export const STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

export const EMPTY_ADDRESS = { name: '', phone: '', email: '', address: '', city: '', state: '', pincode: '' };

export interface Address {
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

/** Returns the tidied address, or the first thing that is wrong with it. */
export function checkAddress(raw: any): { ok: Address } | { error: string; field: keyof Address } {
  const s = (k: string) => String(raw?.[k] ?? '').replace(/\s+/g, ' ').trim();
  const digits = s('phone').replace(/\D/g, '');
  const a: Address = {
    name: s('name'),
    phone: digits.length > 10 ? digits.replace(/^(0|91)/, '') : digits,
    email: s('email').toLowerCase(),
    address: s('address'),
    city: s('city'),
    state: s('state'),
    pincode: s('pincode').replace(/\s/g, ''),
  };
  if (a.name.length < 2 || a.name.length > 60) return { error: 'Enter your full name.', field: 'name' };
  if (!/^[6-9]\d{9}$/.test(a.phone)) return { error: 'Enter a 10-digit mobile number.', field: 'phone' };
  if (a.email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(a.email)) return { error: 'Enter a valid email address.', field: 'email' };
  if (a.address.length < 8) return { error: 'Enter your house number, street and area.', field: 'address' };
  if (a.address.length > 90) return { error: 'Keep the address under 90 letters; the courier label has no more room.', field: 'address' };
  if (a.city.length < 2 || a.city.length > 40) return { error: 'Enter your city or town.', field: 'city' };
  if (!/^[1-9]\d{5}$/.test(a.pincode)) return { error: 'Enter a 6-digit PIN code.', field: 'pincode' };
  if (!STATES.includes(a.state)) return { error: 'Choose your state.', field: 'state' };
  return { ok: a };
}

export type Stage = 'unpaid' | 'confirmed' | 'printing' | 'shipped' | 'delivered' | 'problem' | 'cancelled';

/** What the buyer sees, worked out from our status and Qikink's. */
export function stageOf(o: { status: string; qikink_state?: string | null; qikink_status?: string | null; awb?: string | null }): Stage {
  if (o.status === 'created') return 'unpaid';
  if (o.status === 'cancelled' || o.status === 'refunded') return 'cancelled';
  const q = (o.qikink_status || '').toLowerCase();
  if (o.status === 'delivered' || q === 'delivered') return 'delivered';
  if (/rto|returned|refused|unavailable|incorrect|incomplete|exception|lost|misrouted|not attempted|maximum attempts|closed|cancelled|otp/.test(q)) return 'problem';
  if (/transit|picked up|out for delivery|manifested|rescheduled/.test(q)) return 'shipped';
  if (/print|stitched|picklisted|dispatch ready|^live$/.test(q)) return 'printing';
  return 'confirmed';
}
