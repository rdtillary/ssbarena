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

export const WRITINGS: WritingDef[] = [
  { id: 'name', badge: 'first_step', label: 'Your name', prefer: 'strap', fonts: CAPS, text: (c) => firstName(c.name) || null },
  { id: 'founder', badge: 'founder', label: "FOUNDING CADET '26", fonts: CAPS, text: () => "FOUNDING CADET '26" },
  { id: 'spark', badge: 'officer_spark', label: 'FUTURE OFFICER', fonts: CAPS, text: () => 'FUTURE OFFICER' },
  { id: 'story', badge: 'storyteller', label: 'SEE. THINK. WRITE.', fonts: ANY, text: () => 'SEE. THINK. WRITE.' },
  { id: 'gd', badge: 'gd_ready', label: 'GD KA SHER', fonts: CAPS, text: () => 'GD KA SHER' },
  { id: 'ppdt5', badge: 'ppdt_5', label: '5× PPDT', fonts: CAPS, text: (c) => `${Math.max(5, c.stats.ppdt)}× PPDT` },
  { id: 'ppdt15', badge: 'ppdt_15', label: 'PPDT VETERAN', fonts: CAPS, text: () => 'PPDT VETERAN' },
  { id: 'olq', badge: 'olq', label: '15 OLQs', fonts: ANY, text: () => 'ALL 15 OLQs' },
  { id: 'olq70', badge: 'olq_70', label: 'OLQ score', fonts: CAPS, text: (c) => `OLQ ${Math.round(c.stats.best_olq ?? 70)}%` },
  { id: 'oir', badge: 'oir', label: 'OIR READY', fonts: CAPS, text: () => 'OIR READY' },
  { id: 'bolt', badge: 'oir_5', label: 'Lightning doodle', doodle: 'bolt' },
  { id: 'wat', badge: 'wat', label: 'WORDS ARE WEAPONS', fonts: ANY, text: () => 'WORDS ARE WEAPONS' },
  { id: 'srt', badge: 'srt', label: 'SITUATION? HANDLED.', fonts: ANY, text: () => 'SITUATION? HANDLED.' },
  { id: 'tat', badge: 'tat', label: 'EVERY STORY NEEDS A HERO', fonts: ANY, text: () => 'EVERY STORY NEEDS A HERO' },
  { id: 'mic', badge: 'lecturette', label: 'Mic doodle', doodle: 'mic' },
  { id: 'mock', badge: 'mock', label: 'EXAM READY', fonts: CAPS, text: () => 'EXAM READY' },
  { id: 'allround', badge: 'all_round', label: 'ALL ROUNDER', fonts: CAPS, text: () => 'ALL ROUNDER' },
  { id: 'target', badge: 'tests_10', label: 'Target doodle', doodle: 'target' },
  { id: 'crown', badge: 'tests_50', label: 'Crown doodle', doodle: 'crown' },
  { id: 'legend', badge: 'tests_50', label: 'ARENA LEGEND', fonts: CAPS, text: () => 'ARENA LEGEND' },
  { id: 'flame', badge: 'streak_3', label: 'Flame doodle', doodle: 'flame' },
  { id: 'streak7', badge: 'streak_7', label: 'DAYS NON-STOP', fonts: CAPS, text: (c) => `${Math.max(7, c.stats.best_streak)} DAYS NON-STOP` },
  { id: 'rukna', badge: 'streak_30', label: 'रुकना मना है', fonts: ['kalam'], text: () => 'रुकना मना है' },
  { id: 'jaihind', badge: 'days_5', label: 'JAI HIND', fonts: CAPS, text: () => 'JAI HIND' },
  { id: 'flag', badge: 'days_5', label: 'Flag doodle', doodle: 'flag' },
  { id: 'dumbbell', badge: 'fit', label: 'Dumbbell doodle', doodle: 'dumbbell' },
  { id: 'iron', badge: 'fit_7', label: 'फ़ौलादी इरादे', fonts: ['kalam'], text: () => 'फ़ौलादी इरादे' },
  { id: 'tasks', badge: 'tasks', label: 'Tick doodle', doodle: 'check' },
  { id: 'star', badge: 'enlisted', label: 'Star doodle', doodle: 'star' },
];

export const MAX_WRITINGS = 14;

export const badgeHint = (badgeId: string) => {
  const b = BADGES.find((x) => x.id === badgeId);
  return b ? b.hint : '';
};

export type ResolvedWriting = WritingDef & { value: string | null };

/** All writings this member has earned, in catalogue order. */
export function earnedWritings(c: ChestCtx): ResolvedWriting[] {
  const ok = new Set(earnedBadges(c.stats).map((b) => b.id));
  return WRITINGS.filter((w) => ok.has(w.badge))
    .map((w) => ({ ...w, value: w.text ? w.text(c) : null }))
    .filter((w) => w.doodle || w.value);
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

export const DEMO_HIDDEN = ['story', 'olq', 'oir', 'ppdt5', 'wat', 'star', 'flag', 'mock'];
