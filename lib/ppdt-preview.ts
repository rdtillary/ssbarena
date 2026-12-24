import { blurredUrl } from '@/lib/media';

/**
 * Blurred previews for PPDT cards: real library pictures, shuffled so that a test
 * never shows its own (the first look must happen under the timer).
 * Tests with no other picture to show are left out of the map.
 */
export function shufflePreviews(scenarios: { id: number; image_url?: string | null }[]): Record<number, string> {
  const own = scenarios.map((s) => blurredUrl(s.image_url));
  const pool = Array.from(new Set(own.filter((u): u is string => Boolean(u))));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const map: Record<number, string> = {};
  scenarios.forEach((s, i) => {
    // The next picture along in the shuffled order, so it is never the test's own.
    const at = own[i] ? pool.indexOf(own[i] as string) : i;
    const pick = pool[(at + 1) % (pool.length || 1)];
    if (pick && pick !== own[i]) map[s.id] = pick;
  });
  return map;
}
