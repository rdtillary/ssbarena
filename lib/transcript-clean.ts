export type SpokenWord = { word: string; start: number; end: number };

/**
 * Reads the words out of word-timing JSON even when it is not valid JSON: the speech AI sometimes
 * drops quotes or keys ({"word":"Sir","63.885,"end":64.4}), escapes everything, or stops midway.
 * Times that cannot be read come back as NaN.
 */
export function salvageWords(raw: string): SpokenWord[] {
  const s = raw.replace(/\\[nrt]/g, ' ').replace(/\\+"/g, '"');
  const hits = Array.from(s.matchAll(/"word"\s*:\s*"([^"]*)"/g));
  return hits
    .map((m, i) => {
      const from = m.index! + m[0].length;
      const rest = s.slice(from, i + 1 < hits.length ? hits[i + 1].index : undefined);
      const times = rest.match(/\d+(?:\.\d+)?/g) || [];
      return { word: m[1].trim(), start: Number(times[0] ?? NaN), end: Number(times[1] ?? NaN) };
    })
    .filter((w) => w.word);
}

/** An answer as plain text: word-timing JSON is turned back into the sentence, typed text is kept. */
export function plainAnswer(text: string): string {
  const at = text.search(/\{(?:\s|\\n)*\\?"words?\\?"\s*:/);
  if (at < 0) return text;
  const tail = text.slice(at);
  const close = tail.lastIndexOf('}');
  const after = close >= 0 ? tail.slice(close + 1).trim() : '';
  // Anything after the last brace is speech or typing, unless the JSON itself was cut off there.
  const typedAfter = after && !/[{}[\]]|"\s*:/.test(after) && !/^,/.test(after) ? after : '';
  return [text.slice(0, at).trim(), ...salvageWords(tail).map((w) => w.word), typedAfter].filter(Boolean).join(' ');
}
