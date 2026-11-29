// A custom test lives in this browser tab only (sessionStorage).
export const PICTURE_KEY = 'ssb_custom_ppdt';
const PLAN_KEY = 'ssb_custom_test';

// Fixed timers. WAT uses WAT_SECONDS from lib/wat-words.
export const PPDT_OBSERVE_SECONDS = 30;
export const PPDT_WRITE_SECONDS = 240;
export const SRT_ITEM_SECONDS = 30;

export interface CustomPlan {
  ppdt: number[]; // scenario ids
  observe: number; // seconds
  write: number; // seconds
  words: string[];
  wordSeconds: number;
  situations: string[];
  ppdtDone: number;
  wat?: string[]; // responses, set once that part is finished
  srt?: string[];
}

export function readPlan(): CustomPlan | null {
  try {
    return JSON.parse(sessionStorage.getItem(PLAN_KEY) || 'null');
  } catch {
    return null;
  }
}

export function writePlan(plan: CustomPlan) {
  sessionStorage.setItem(PLAN_KEY, JSON.stringify(plan));
}

export function pickRandom<T>(list: T[], count: number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, count);
}
