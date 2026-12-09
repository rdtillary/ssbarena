// SSB-style chest number: what gets written on it, and when.
// Every writing is unlocked by a badge from lib/gamification.ts, so the bib only fills up with real work.

import { BADGES, earnedBadges, type MemberStats } from '@/lib/gamification';

export type Doodle = 'star' | 'flame' | 'bolt' | 'crown' | 'target' | 'mic' | 'dumbbell' | 'flag' | 'check' | 'heart';
export type PenFont = 'kalam' | 'kalamBold' | 'architects' | 'caveat' | 'shadows';

export type ChestCtx = { name: string; stats: MemberStats };

export type WritingDef = {
  id: string;
  /** Badge id that unlocks it. */
  badge: string;
  text?: (c: ChestCtx) => string | null;
  doodle?: Doodle;
  /** Fonts it may be written in (picked at random). */
  fonts?: PenFont[];
  /** Strap writings go down a shoulder strap like a surname. */
  prefer?: 'strap';
  /** Short label for settings. */
  label: string;
};

const ANY: PenFont[] = ['kalam', 'kalamBold', 'architects', 'shadows', 'caveat'];
const CAPS: PenFont[] = ['kalamBold', 'architects', 'kalam', 'shadows'];

/** Name to show next to the bib: never a full phone number or email (same masking as the community page). */
export const displayName = (full: string) => {
  const t = (full || '').trim();
  if (!t) return '';
  if (t.includes('@')) {
    const [u, d] = t.split('@');
    return `${u.slice(0, 3)}***@${d || ''}`;
  }
  const digits = t.replace(/\D/g, '');
  if (digits.length >= 6) return `${digits.slice(0, 4)}******`;
  return t.split(/\s+/)[0];
};

export const firstName = (full: string) => {
  if (/@|\d/.test(full || '')) return '';
  const w = (full || '').trim().split(/\s+/)[0] || '';
  const clean = w.replace(/[^A-Za-z]/g, '').toUpperCase();
  return clean.length >= 2 ? clean.slice(0, 10) : '';
};

// Mostly Hindi and Hinglish, with the war cries of Indian Army regiments, the way candidates fill their bibs.
const HI: PenFont[] = ['kalam'];
export const WRITINGS: WritingDef[] = [
  { id: 'name', badge: 'first_step', label: 'Your name', prefer: 'strap', fonts: CAPS, text: (c) => firstName(c.name) || null },
  { id: 'jaihind', badge: 'enlisted', label: 'जय हिन्द', fonts: HI, text: () => 'जय हिन्द' },
  { id: 'founder', badge: 'founder', label: "Pehla Batch '26", fonts: ANY, text: () => "Pehla Batch '26" },
  { id: 'fauji', badge: 'officer_spark', label: 'Fauji banna hai!', fonts: ANY, text: () => 'Fauji banna hai!' },
  { id: 'kahani', badge: 'storyteller', label: 'Kahani me dum hai', fonts: ANY, text: () => 'Kahani me dum hai' },
  { id: 'gd', badge: 'gd_ready', label: 'GD ka sher', fonts: CAPS, text: () => 'GD KA SHER' },
  { id: 'ppdt5', badge: 'ppdt_5', label: '5× PPDT', fonts: CAPS, text: (c) => `${Math.max(5, c.stats.ppdt)}× PPDT` },
  { id: 'para', badge: 'ppdt_15', label: 'बलिदान परम धर्म (Para)', fonts: HI, text: () => 'बलिदान परम धर्म' },
  { id: 'olq', badge: 'olq', label: 'OLQ me dum hai', fonts: ANY, text: () => 'OLQ me dum hai' },
  { id: 'olq70', badge: 'olq_70', label: 'OLQ score', fonts: CAPS, text: (c) => `OLQ ${Math.round(c.stats.best_olq ?? 70)}%` },
  { id: 'recommended', badge: 'olq_70', label: 'Recommended hoke aana hai', fonts: ANY, text: () => 'Recommended hoke aana hai' },
  { id: 'dimaag', badge: 'oir', label: 'Dimaag ki batti on', fonts: ANY, text: () => 'Dimaag ki batti on' },
  { id: 'bolt', badge: 'oir_5', label: 'Lightning doodle', doodle: 'bolt' },
  { id: 'shabd', badge: 'wat', label: 'Shabd hi shastra', fonts: ANY, text: () => 'Shabd hi shastra' },
  { id: 'srt', badge: 'srt', label: 'Situation? Sambhal lenge', fonts: ANY, text: () => 'Situation? Sambhal lenge' },
  { id: 'madras', badge: 'srt', label: 'Veera Madrasi, Adi Kollu! (Madras)', fonts: CAPS, text: () => 'Veera Madrasi, Adi Kollu!' },
  { id: 'hero', badge: 'tat', label: 'Har kahani ka hero main', fonts: ANY, text: () => 'Har kahani ka hero main' },
  { id: 'mahar', badge: 'lecturette', label: 'Bolo Hindustan ki Jai! (Mahar)', fonts: CAPS, text: () => 'Bolo Hindustan ki Jai!' },
  { id: 'mic', badge: 'lecturette', label: 'Mic doodle', doodle: 'mic' },
  { id: 'maratha', badge: 'mock', label: 'Chhatrapati Shivaji Maharaj ki Jai (Maratha LI)', fonts: CAPS, text: () => 'Bol Shri Chhatrapati Shivaji Maharaj ki Jai!' },
  { id: 'jat', badge: 'all_round', label: 'Jat Balwan, Jai Bhagwan (Jat)', fonts: CAPS, text: () => 'Jat Balwan, Jai Bhagwan!' },
  { id: 'nihal', badge: 'tests_10', label: 'Jo Bole So Nihal (Sikh)', fonts: CAPS, text: () => 'Jo Bole So Nihal, Sat Sri Akal!' },
  { id: 'raja', badge: 'tests_50', label: 'Raja Ramchandra ki Jai (Raj Rif)', fonts: CAPS, text: () => 'Raja Ramchandra ki Jai!' },
  { id: 'crown', badge: 'tests_50', label: 'Crown doodle', doodle: 'crown' },
  { id: 'thakna', badge: 'streak_3', label: 'Thakna mana hai', fonts: ANY, text: () => 'Thakna mana hai' },
  { id: 'flame', badge: 'streak_3', label: 'Flame doodle', doodle: 'flame' },
  { id: 'gorkha', badge: 'streak_7', label: 'Jai Mahakali, Ayo Gorkhali (Gorkha)', fonts: CAPS, text: () => 'Jai Mahakali, Ayo Gorkhali!' },
  { id: 'dilmange', badge: 'streak_30', label: 'Yeh Dil Maange More!', fonts: CAPS, text: () => 'Yeh Dil Maange More!' },
  { id: 'rukna', badge: 'streak_30', label: 'रुकना मना है', fonts: HI, text: () => 'रुकना मना है' },
  { id: 'bharat', badge: 'days_5', label: 'भारत माता की जय', fonts: HI, text: () => 'भारत माता की जय' },
  { id: 'flag', badge: 'days_5', label: 'Flag doodle', doodle: 'flag' },
  { id: 'garhwal', badge: 'fit', label: 'Badri Vishal Lal ki Jai (Garhwal)', fonts: CAPS, text: () => 'Badri Vishal Lal ki Jai!' },
  { id: 'dumbbell', badge: 'fit', label: 'Dumbbell doodle', doodle: 'dumbbell' },
  { id: 'iron', badge: 'fit_7', label: 'फ़ौलादी इरादे', fonts: HI, text: () => 'फ़ौलादी इरादे' },
  { id: 'dogra', badge: 'fit_7', label: 'Jwala Mata ki Jai (Dogra)', fonts: CAPS, text: () => 'Jwala Mata ki Jai!' },
  { id: 'kumaon', badge: 'tasks', label: 'Kalika Mata ki Jai (Kumaon)', fonts: CAPS, text: () => 'Kalika Mata ki Jai!' },
  { id: 'veer', badge: 'pro', label: 'वीर भोग्या वसुन्धरा', fonts: HI, text: () => 'वीर भोग्या वसुन्धरा' },
];

export const MAX_WRITINGS = 10;

export const badgeHint = (badgeId: string) => {
  const b = BADGES.find((x) => x.id === badgeId);
  return b ? b.hint : '';
};

// Which writings go on first when there are more than fit: name, war cries and Hindi, then Hinglish, then doodles.
const weight = (w: WritingDef) =>
  w.id === 'name' ? 9 : /\(/.test(w.label) || /[\u0900-\u097F]/.test(w.label) ? 5 : w.doodle ? 1 : /\d/.test(w.label) ? 2 : 3;

export type ResolvedWriting = WritingDef & { value: string | null };

/** All writings this member has earned, in catalogue order. */
export function earnedWritings(c: ChestCtx): ResolvedWriting[] {
  const ok = new Set(earnedBadges(c.stats).map((b) => b.id));
  return WRITINGS.filter((w) => ok.has(w.badge))
    .map((w) => ({ ...w, value: w.text ? w.text(c) : null }))
    .filter((w) => w.doodle || w.value)
    .sort((a, b) => weight(b) - weight(a));
}

// ---- Small deterministic random ----

export function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ---- Preferences (profiles.chest_hidden / chest_seed, or this device until the SQL is run) ----

export type ChestPrefs = { hidden: string[]; seed: number };

const localKey = (uid: string) => `ssb_chest_prefs_${uid}`;

export function readPrefs(profile: any, uid: string): ChestPrefs {
  if (profile && Array.isArray(profile.chest_hidden)) {
    return { hidden: profile.chest_hidden, seed: Number(profile.chest_seed) || 0 };
  }
  try {
    const p = JSON.parse(localStorage.getItem(localKey(uid)) || 'null');
    if (p && Array.isArray(p.hidden)) return { hidden: p.hidden, seed: Number(p.seed) || 0 };
  } catch {}
  return { hidden: [], seed: 0 };
}

export async function savePrefs(supabase: any, uid: string, prefs: ChestPrefs) {
  try {
    localStorage.setItem(localKey(uid), JSON.stringify(prefs));
  } catch {}
  const { error } = await supabase.from('profiles').update({ chest_hidden: prefs.hidden, chest_seed: prefs.seed }).eq('id', uid);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('chest-prefs', { detail: prefs }));
  return !error;
}

/** Until the chest_no column exists, a stable stand-in number from the user id. */
export const provisionalChestNo = (uid: string) => 100 + (hashStr(uid) % 900);

export const emptyStats = (joined: string, isPro: boolean): MemberStats => ({
  handle: '',
  name: '',
  avatar: 0,
  joined_at: joined,
  is_pro: isPro,
  ppdt: 0,
  olq: 0,
  best_olq: null,
  oir: 0,
  wat: 0,
  tat: 0,
  srt: 0,
  csss: 0,
  opam: 0,
  lecturette: 0,
  mock: 0,
  tasks: 0,
  physical: 0,
  full_days: 0,
  active_days: 0,
  best_streak: 0,
  current_streak: 0,
  last_active: null,
});

/** What logged-out visitors see. */
export const DEMO: { no: number; pro: boolean; ctx: ChestCtx } = {
  no: 21,
  pro: true,
  ctx: {
    name: 'Arjun',
    stats: {
      ...emptyStats('2026-11-20T00:00:00Z', true),
      ppdt: 6,
      olq: 3,
      best_olq: 78,
      oir: 6,
      wat: 2,
      srt: 1,
      lecturette: 1,
      active_days: 9,
      best_streak: 9,
      current_streak: 9,
      physical: 3,
      tasks: 10,
      full_days: 2,
    },
  },
};

export const DEMO_HIDDEN = ['kahani', 'olq', 'dimaag', 'ppdt5', 'flag', 'founder'];
