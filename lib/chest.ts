// SSB-style chest number: what gets written on it, and when.
// Every writing is unlocked by a badge from lib/gamification.ts, so the bib only fills up with real work.

import { BADGES, earnedBadges, type MemberStats } from '@/lib/gamification';

export type Doodle = 'star' | 'flame' | 'bolt' | 'crown' | 'target' | 'mic' | 'dumbbell' | 'flag' | 'check' | 'heart';
export type PenFont = 'kalam' | 'kalamBold' | 'architects' | 'caveat' | 'shadows';

export type ChestCtx = { name: string; stats: MemberStats; regiment?: string; no?: number };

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

// One regiment per chest number: its war cry is the only regimental line on the bib.
export const REGIMENTS = [
  { id: 'sikh', name: 'Sikh Regiment', cry: 'Jo Bole So Nihal, Sat Sri Akal!' },
  { id: 'gorkha', name: 'Gorkha Rifles', cry: 'Jai Mahakali, Ayo Gorkhali!' },
  { id: 'rajrif', name: 'Rajputana Rifles', cry: 'Raja Ramchandra ki Jai!' },
  { id: 'jat', name: 'Jat Regiment', cry: 'Jat Balwan, Jai Bhagwan!' },
  { id: 'dogra', name: 'Dogra Regiment', cry: 'Jwala Mata ki Jai!' },
  { id: 'garhwal', name: 'Garhwal Rifles', cry: 'Badri Vishal Lal ki Jai!' },
  { id: 'kumaon', name: 'Kumaon Regiment', cry: 'Kalika Mata ki Jai!' },
  { id: 'maratha', name: 'Maratha Light Infantry', cry: 'Bol Shri Chhatrapati Shivaji Maharaj ki Jai!' },
  { id: 'madras', name: 'Madras Regiment', cry: 'Veera Madrasi, Adi Kollu, Adi Kollu!' },
  { id: 'mahar', name: 'Mahar Regiment', cry: 'Bolo Hindustan ki Jai!' },
  { id: 'rajput', name: 'Rajput Regiment', cry: 'Bol Bajrang Bali ki Jai!' },
  { id: 'para', name: 'Parachute Regiment', cry: 'बलिदान परम धर्म' },
  { id: 'arty', name: 'Regiment of Artillery', cry: 'Sarvatra Izzat-o-Iqbal!' },
];

// Defaults come from the first 12 only, so adding a regiment never changes the one a member already has.
const DEFAULT_REGIMENTS = 12;

export const regimentFor = (c: ChestCtx, no: number) =>
  REGIMENTS.find((r) => r.id === c.regiment) || REGIMENTS[(no * 7 + 3) % DEFAULT_REGIMENTS];

// Mostly Hindi and Hinglish, with one Indian Army regiment's war cry, the way candidates fill their bibs.
const HI: PenFont[] = ['kalam'];
export const WRITINGS: WritingDef[] = [
  { id: 'name', badge: 'first_step', label: 'Your name', prefer: 'strap', fonts: CAPS, text: (c) => firstName(c.name) || null },
  { id: 'jaihind', badge: 'enlisted', label: 'जय हिन्द', fonts: HI, text: () => 'जय हिन्द' },
  { id: 'founder', badge: 'founder', label: "Pehla Batch '26", fonts: ANY, text: () => "Pehla Batch '26" },
  { id: 'fauji', badge: 'officer_spark', label: 'Fauji banna hai!', fonts: ANY, text: () => 'Fauji banna hai!' },
  { id: 'warcry', badge: 'storyteller', label: "Your regiment's war cry", fonts: ['kalamBold', 'kalam'], text: (c) => regimentFor(c, c.no ?? 0).cry },
  { id: 'kahani', badge: 'storyteller', label: 'Kahani me dum hai', fonts: ANY, text: () => 'Kahani me dum hai' },
  { id: 'gd', badge: 'gd_ready', label: 'GD ka sher', fonts: CAPS, text: () => 'GD KA SHER' },
  { id: 'ppdt5', badge: 'ppdt_5', label: '5× PPDT', fonts: CAPS, text: (c) => `${Math.max(5, c.stats.ppdt)}× PPDT` },
  { id: 'ustaad', badge: 'ppdt_15', label: 'PPDT ka ustaad', fonts: ANY, text: () => 'PPDT ka ustaad' },
  { id: 'olq', badge: 'olq', label: 'OLQ me dum hai', fonts: ANY, text: () => 'OLQ me dum hai' },
  { id: 'olq70', badge: 'olq_70', label: 'OLQ score', fonts: CAPS, text: (c) => `OLQ ${Math.round(c.stats.best_olq ?? 70)}%` },
  { id: 'recommended', badge: 'olq_70', label: 'Recommended hoke aana hai', fonts: ANY, text: () => 'Recommended hoke aana hai' },
  { id: 'dimaag', badge: 'oir', label: 'Dimaag ki batti on', fonts: ANY, text: () => 'Dimaag ki batti on' },
  { id: 'bolt', badge: 'oir_5', label: 'Lightning doodle', doodle: 'bolt' },
  { id: 'shabd', badge: 'wat', label: 'Shabd hi shastra', fonts: ANY, text: () => 'Shabd hi shastra' },
  { id: 'srt', badge: 'srt', label: 'Situation? Sambhal lenge', fonts: ANY, text: () => 'Situation? Sambhal lenge' },
  { id: 'hero', badge: 'tat', label: 'Har kahani ka hero main', fonts: ANY, text: () => 'Har kahani ka hero main' },
  { id: 'mic', badge: 'lecturette', label: 'Mic pe aag', fonts: ANY, text: () => 'Mic pe aag' },
  { id: 'micdoodle', badge: 'lecturette', label: 'Mic doodle', doodle: 'mic' },
  { id: 'exam', badge: 'mock', label: 'Exam? Phod denge', fonts: ANY, text: () => 'Exam? Phod denge' },
  { id: 'fanmaula', badge: 'all_round', label: 'Har fan maula', fonts: ANY, text: () => 'Har fan maula' },
  { id: 'mehnat', badge: 'tests_10', label: 'Mehnat rang layegi', fonts: ANY, text: () => 'Mehnat rang layegi' },
  { id: 'baadshah', badge: 'tests_50', label: 'Arena ka baadshah', fonts: CAPS, text: () => 'ARENA KA BAADSHAH' },
  { id: 'crown', badge: 'tests_50', label: 'Crown doodle', doodle: 'crown' },
  { id: 'thakna', badge: 'streak_3', label: 'Thakna mana hai', fonts: ANY, text: () => 'Thakna mana hai' },
  { id: 'flame', badge: 'streak_3', label: 'Flame doodle', doodle: 'flame' },
  { id: 'nobreak', badge: 'streak_7', label: 'Din gin, no break', fonts: ANY, text: (c) => `${Math.max(7, c.stats.best_streak)} din, no break` },
  { id: 'dilmange', badge: 'streak_30', label: 'Yeh Dil Maange More!', fonts: CAPS, text: () => 'Yeh Dil Maange More!' },
  { id: 'rukna', badge: 'streak_30', label: 'रुकना मना है', fonts: HI, text: () => 'रुकना मना है' },
  { id: 'bharat', badge: 'days_5', label: 'भारत माता की जय', fonts: HI, text: () => 'भारत माता की जय' },
  { id: 'flag', badge: 'days_5', label: 'Flag doodle', doodle: 'flag' },
  { id: 'fithit', badge: 'fit', label: 'Fit hai toh hit hai', fonts: ANY, text: () => 'Fit hai toh hit hai' },
  { id: 'dumbbell', badge: 'fit', label: 'Dumbbell doodle', doodle: 'dumbbell' },
  { id: 'iron', badge: 'fit_7', label: 'फ़ौलादी इरादे', fonts: HI, text: () => 'फ़ौलादी इरादे' },
  { id: 'kaam', badge: 'tasks', label: 'Kaam pehle, aaram baad', fonts: ANY, text: () => 'Kaam pehle, aaram baad' },
  { id: 'seva', badge: 'pro', label: 'सेवा परमो धर्मः', fonts: HI, text: () => 'सेवा परमो धर्मः' },
];

export const MAX_WRITINGS = 10;

export const badgeHint = (badgeId: string) => {
  const b = BADGES.find((x) => x.id === badgeId);
  return b ? b.hint : '';
};

// Which writings go on first when there are more than fit: name, war cries and Hindi, then Hinglish, then doodles.
const weight = (w: WritingDef) =>
  w.id === 'name' ? 9 : w.id === 'warcry' ? 8 : /[\u0900-\u097F]/.test(w.label) ? 5 : w.doodle ? 1 : /\d/.test(w.label) ? 2 : 3;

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

export type ChestPrefs = { hidden: string[]; seed: number; regiment?: string };

// The chosen regiment rides along in chest_hidden as 'reg:<id>' so no extra column is needed.
const unpack = (hidden: string[], seed: number): ChestPrefs => ({
  hidden: hidden.filter((h) => !h.startsWith('reg:')),
  seed,
  regiment: hidden.find((h) => h.startsWith('reg:'))?.slice(4),
});
const pack = (p: ChestPrefs) => [...p.hidden, ...(p.regiment ? [`reg:${p.regiment}`] : [])];

const localKey = (uid: string) => `ssb_chest_prefs_${uid}`;

export function readPrefs(profile: any, uid: string): ChestPrefs {
  if (profile && Array.isArray(profile.chest_hidden)) {
    return unpack(profile.chest_hidden, Number(profile.chest_seed) || 0);
  }
  try {
    const p = JSON.parse(localStorage.getItem(localKey(uid)) || 'null');
    if (p && Array.isArray(p.hidden)) return unpack(p.hidden, Number(p.seed) || 0);
  } catch {}
  return { hidden: [], seed: 0 };
}

export async function savePrefs(supabase: any, uid: string, prefs: ChestPrefs) {
  try {
    localStorage.setItem(localKey(uid), JSON.stringify({ hidden: pack(prefs), seed: prefs.seed }));
  } catch {}
  const { error } = await supabase.from('profiles').update({ chest_hidden: pack(prefs), chest_seed: prefs.seed }).eq('id', uid);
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
