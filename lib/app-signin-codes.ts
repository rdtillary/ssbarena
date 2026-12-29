import crypto from 'crypto';
import { SIGNIN_TTL_MS } from './app-signin';

// Kept in memory: the site runs as one server, and a number lives for 5 minutes at most.
// On globalThis, because Next.js can load this file once per route.
type Store = { codes: Map<string, { code: string; at: number }>; misses: Map<string, { n: number; at: number }> };
const memo = globalThis as { __appSignin?: Store };
const store = (memo.__appSignin ??= { codes: new Map(), misses: new Map() });

const MAX_CODES = 5000;
const MAX_MISSES = 10;

function dropOld(map: Map<string, { at: number }>) {
  const now = Date.now();
  map.forEach((v, k) => { if (now - v.at > SIGNIN_TTL_MS) map.delete(k); });
}

/** A 6-digit number for this Google code. Reloading the page gives the same number. */
export function numberFor(code: string): string | null {
  dropOld(store.codes);
  let found: string | null = null;
  store.codes.forEach((v, k) => { if (v.code === code) found = k; });
  if (found) return found;
  if (store.codes.size >= MAX_CODES) return null;
  let number: string;
  do number = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0'); while (store.codes.has(number));
  store.codes.set(number, { code, at: Date.now() });
  return number;
}

/** The Google code behind a number, once. 'blocked' after too many wrong numbers from one place. */
export function redeem(number: string, from: string): string | 'blocked' | null {
  dropOld(store.codes);
  dropOld(store.misses);
  const miss = store.misses.get(from);
  if (miss && miss.n >= MAX_MISSES) return 'blocked';
  const hit = store.codes.get(number);
  if (!hit) {
    store.misses.set(from, { n: (miss?.n ?? 0) + 1, at: miss?.at ?? Date.now() });
    return null;
  }
  store.codes.delete(number);
  return hit.code;
}
