// Daily picks for the free SEO pages (WAT, SRT, OIR). Server-side only: it pulls in the practice data.
import { WAT_SETS } from './wat-words';
import { SRT_SETS } from './srt';
import oirSets from '@/oir-sets-04-to-08.json';

export { SITE_URL, SEO_PAGES, SEO_PATHS, FACTS_CHECKED_ON } from './seo-pages';

// ---- Daily picks: one rotation per day in India time (IST, UTC+5:30). ----

const IST_OFFSET_MS = 330 * 60 * 1000;

/** Whole days since 1 Jan 1970 in IST. */
export function istDayNumber(now = new Date()): number {
  return Math.floor((now.getTime() + IST_OFFSET_MS) / 86_400_000);
}

export function istDateLabel(day = istDayNumber()): string {
  return new Date(day * 86_400_000).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

// A stride that shares no factor with the list length walks every item once before repeating,
// without showing neighbouring items (often similar) on neighbouring days.
const STRIDE = 37;
const pick = <T,>(list: T[], day: number, offset = 0): T =>
  list[(((day + offset) * STRIDE) % list.length + list.length) % list.length];

const ALL_WAT_WORDS: string[] = Array.from(new Set(WAT_SETS.flatMap((s) => s.words)));
const ALL_SITUATIONS: string[] = SRT_SETS.flatMap((s) => s.situations);

export interface OirQuestion {
  category: string;
  question_text: string;
  options: string[];
  correct_index: number;
  explanation?: string;
}
const ALL_OIR: OirQuestion[] = (oirSets as { questions: OirQuestion[] }[]).flatMap((s) => s.questions);

/** Word of the day plus a 10-word timed drill (the word of the day comes first). */
export function watForDay(day = istDayNumber()): string[] {
  const words: string[] = [];
  for (let i = 0; words.length < 10 && i < 40; i++) {
    const w = pick(ALL_WAT_WORDS, day * 10 + i);
    if (!words.includes(w)) words.push(w);
  }
  return words;
}

/** Five situations a day. */
export function srtForDay(day = istDayNumber()): string[] {
  const out: string[] = [];
  for (let i = 0; out.length < 5 && i < 20; i++) {
    const s = pick(ALL_SITUATIONS, day * 5 + i);
    if (!out.includes(s)) out.push(s);
  }
  return out;
}

export function oirForDay(day = istDayNumber()): OirQuestion {
  return pick(ALL_OIR, day);
}
