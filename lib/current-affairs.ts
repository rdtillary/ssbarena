// Shared by the Current Affairs page, its API routes and the daily generator.

export type CaCategory = 'Defence' | 'National' | 'International' | 'Sci-Tech' | 'Economy' | 'Sports & Awards';

export const CA_CATEGORIES: CaCategory[] = ['Defence', 'National', 'International', 'Sci-Tech', 'Economy', 'Sports & Awards'];

export type CaCard = {
  id: number;
  day: string; // YYYY-MM-DD (IST)
  position: number;
  category: CaCategory;
  headline: string;
  points: string[]; // 3 short lines
  ssb_angle: string; // one line
  image_url: string | null;
  image_credit: string | null;
  image_link: string | null;
  source_name: string | null;
  source_url: string | null;
};

export type CaQuizQuestion = {
  q: string;
  options: string[]; // 4
  answer: number; // index into options
  explain: string;
};

export type CaDayResponse = {
  day: string | null; // the set shown
  cards: CaCard[];
  total: number; // cards in the full set
  quiz: CaQuizQuestion[]; // empty when locked
  locked: null | 'signin' | 'pro';
  isPro: boolean;
  freeDay: string | null; // the user's one free day
  savedIds: number[];
  pastDays: string[]; // published days, newest first (Pro can open them)
  quizScore: { score: number; total: number } | null;
  nextAt: string; // ISO time of the next 6 AM IST set
};

/** Cards are made at 5 AM IST and go live at 6 AM IST. */
export const CA_GENERATE_HOUR_IST = 5;
export const CA_PUBLISH_HOUR_IST = 6;
export const CA_CARDS_PER_DAY = 15;
export const CA_QUIZ_SIZE = 10;
export const CA_GUEST_PREVIEW = 3;

const IST_MS = 5.5 * 60 * 60 * 1000;

/** Today's date in India, as YYYY-MM-DD. */
export function istDay(now = Date.now()): string {
  return new Date(now + IST_MS).toISOString().slice(0, 10);
}

/** The UTC moment of HH:00 IST on an IST date. */
export function istTime(day: string, hour: number): Date {
  return new Date(Date.parse(`${day}T00:00:00Z`) + hour * 3600_000 - IST_MS);
}

/** Next 6 AM IST from now. */
export function nextPublishAt(now = Date.now()): Date {
  const today = istTime(istDay(now), CA_PUBLISH_HOUR_IST);
  return today.getTime() > now ? today : new Date(today.getTime() + 24 * 3600_000);
}

export function dayLabel(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

export const CATEGORY_STYLE: Record<string, { chip: string; from: string; to: string; emoji: string }> = {
  Defence: { chip: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30', from: '#064E3B', to: '#0F172A', emoji: '🪖' },
  National: { chip: 'bg-orange-500/20 text-orange-300 border-orange-400/30', from: '#7C2D12', to: '#0F172A', emoji: '🇮🇳' },
  International: { chip: 'bg-sky-500/20 text-sky-300 border-sky-400/30', from: '#0C4A6E', to: '#0F172A', emoji: '🌍' },
  'Sci-Tech': { chip: 'bg-violet-500/20 text-violet-300 border-violet-400/30', from: '#4C1D95', to: '#0F172A', emoji: '🚀' },
  Economy: { chip: 'bg-yellow-500/20 text-yellow-300 border-yellow-400/30', from: '#713F12', to: '#0F172A', emoji: '📈' },
  'Sports & Awards': { chip: 'bg-pink-500/20 text-pink-300 border-pink-400/30', from: '#831843', to: '#0F172A', emoji: '🏅' },
};
