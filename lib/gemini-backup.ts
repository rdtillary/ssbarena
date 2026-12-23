/**
 * Gemini as the backup AI whenever Groq fails (busy, out of quota, down or retired model).
 *
 * Keys: GEMINI_API_KEYS on the server, comma-separated, used in order; the next key is tried
 * when one hits its limit. GEMINI_API_KEY / GOOGLE_API_KEY are also picked up.
 * Models: GEMINI_MODELS (comma-separated) or the defaults below; if Google retires them,
 * the models the key currently offers are looked up and used instead.
 */

import { plainAnswer, salvageWords } from '@/lib/transcript-clean';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
// "-latest" aliases follow Google's current Flash models, so they survive retirements
// (gemini-2.x was retired for new keys in Dec 2026). Named ones are what Google pointed to then.
const DEFAULT_MODELS = ['gemini-flash-latest', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.8-flash'];

// Models Google answered 404/400 for (retired or unknown): skipped until the server restarts.
const deadModels = new Set<string>();
// The model that answered last: tried first next time, so a retired default costs nothing.
let lastGood: string | null = null;

const clean = (k: string) => k.replace(/^\s*[A-Z_]+\s*=\s*/, '').replace(/^["'\s]+|["'\s]+$/g, '');

export function geminiKeys(): string[] {
  const raw = [process.env.GEMINI_API_KEYS, process.env.GEMINI_API_KEY, process.env.GOOGLE_API_KEY]
    .filter(Boolean)
    .join(',');
  return Array.from(new Set(raw.split(/[,\s]+/).map(clean).filter((k) => k.length > 20)));
}

export const hasGemini = () => geminiKeys().length > 0;

function envModels(): string[] {
  const list = (process.env.GEMINI_MODELS || '').split(',').map((m) => m.trim()).filter(Boolean);
  return list.length ? list : DEFAULT_MODELS;
}

// Models this key can use right now, used only after a default model is refused as unknown.
let discovered: string[] | null = null;
async function discoverModels(key: string): Promise<string[]> {
  if (discovered) return discovered;
  try {
    const res = await fetch(`${BASE}/models?pageSize=200&key=${key}`, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return [];
    const data = await res.json();
    const ids: string[] = (data?.models || [])
      .filter((m: any) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m: any) => String(m.name).replace(/^models\//, ''))
      .filter((id: string) => /flash/i.test(id) && !/image|tts|live|audio-dialog|thinking-exp|embedding/i.test(id));
    // Newest version first; stable before preview; full Flash before Lite.
    const ver = (id: string) => parseFloat((id.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || '0');
    const rank = (id: string) => (/lite/i.test(id) ? 1 : 0) + (/preview|exp/i.test(id) ? 0.5 : 0);
    discovered = ids
      .filter((id) => !deadModels.has(id))
      .sort((a, b) => ver(b) - ver(a) || rank(a) - rank(b))
      .slice(0, 6);
    return discovered;
  } catch {
    return [];
  }
}

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

/** One request through every key and model until one answers. Throws the last error. */
async function generate(system: string, parts: Part[], opts: { json?: boolean; temperature?: number; timeoutMs?: number } = {}) {
  const keys = geminiKeys();
  if (!keys.length) throw new Error('No Gemini backup key on the server (GEMINI_API_KEYS).');
  let lastError = 'Gemini backup failed.';
  for (const key of keys) {
    const models = [...(lastGood ? [lastGood] : []), ...envModels()].filter((m) => !deadModels.has(m));
    if (!models.length) models.push(...(await discoverModels(key)));
    const tried = new Set<string>();
    for (let i = 0; i < models.length && tried.size < 10; i++) {
      const model = models[i];
      if (tried.has(model) || deadModels.has(model)) continue;
      tried.add(model);
      let res: Response;
      try {
        res = await fetch(`${BASE}/models/${model}:generateContent?key=${key}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: 'user', parts }],
            generationConfig: {
              temperature: opts.temperature ?? 0.3,
              ...(opts.json ? { responseMimeType: 'application/json' } : {}),
            },
          }),
          signal: AbortSignal.timeout(opts.timeoutMs ?? 60_000),
        });
      } catch (e: any) {
        lastError = `Gemini ${model}: ${e?.name === 'TimeoutError' ? 'timed out' : 'unreachable'}`;
        console.error('[gemini-backup]', lastError);
        continue;
      }
      if (res.ok) {
        const data = await res.json();
        const text = (data?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('');
        if (text.trim()) {
          lastGood = model;
          return text;
        }
        lastError = `Gemini ${model}: empty answer`;
        continue;
      }
      const body = (await res.text().catch(() => '')).slice(0, 300);
      lastError = `Gemini ${model} (${res.status}): ${body}`;
      console.error('[gemini-backup]', lastError);
      if (res.status === 429 || res.status === 401 || res.status === 403) break; // this key is used up or bad: next key
      if (res.status === 404 || (res.status === 400 && /model|not found|not supported/i.test(body))) {
        deadModels.add(model);
        if (lastGood === model) lastGood = null;
      }
      if (res.status === 404 || res.status === 400 || res.status === 503) {
        for (const m of await discoverModels(key)) if (!models.includes(m)) models.push(m);
      }
    }
  }
  throw new Error(lastError);
}

/** Chat-style request; returns the model's text (JSON when json is true). */
export function geminiText(system: string, user: string, opts: { json?: boolean; temperature?: number } = {}) {
  return generate(system, [{ text: user }], opts);
}

const STT_SYSTEM = `You transcribe English speech (Indian accent, sometimes mixed with Hindi words) for a speaking test.
Write EXACTLY what is said, word for word. Keep every filler (uh, um, umm, er, hmm) and every repeated or broken word ("the- the", "he, he"). Do not correct grammar, do not summarise, do not add words.
Give each word its start and end time in seconds from the beginning of the recording, as accurately as you can; leave gaps where the speaker is silent.
If there is no speech, return an empty list.
Return ONLY JSON: {"words":[{"word":"...","start":0.0,"end":0.0}]}`;

const STT_TEXT_SYSTEM = `You transcribe English speech (Indian accent, sometimes mixed with Hindi words) for a speaking test.
Write EXACTLY what is said, word for word, as plain sentences. Do not correct grammar, do not summarise, do not add words, notes, labels or timestamps.
If there is no speech, reply with only: NO_SPEECH`;

const spread = (list: string[]) => list.map((w, i) => ({ word: ` ${w}`, start: i * 0.4, end: i * 0.4 + 0.35 }));

/**
 * Speech-to-text backup. Returns the same shape the Whisper code reads:
 * { text, words: [{ word, start, end }], segments: [] }. Word times are Gemini's estimate.
 * With timed: false it asks for plain text only, which is faster and has no JSON to go wrong;
 * word times are then spread evenly.
 */
export async function geminiTranscribe(file: File, { timed = true }: { timed?: boolean } = {}) {
  const mimeType = (file.type || 'audio/webm').split(';')[0];
  const data = Buffer.from(await file.arrayBuffer()).toString('base64');
  const raw = await generate(
    timed ? STT_SYSTEM : STT_TEXT_SYSTEM,
    [{ inlineData: { mimeType, data } }, { text: 'Transcribe this recording.' }],
    { json: timed, temperature: 0, timeoutMs: 90_000 }
  );
  const result = (words: { word: string; start: number; end: number }[]) => ({
    text: words.map((w) => w.word.trim()).join(' '),
    words,
    segments: [] as any[],
    provider: 'gemini',
  });

  if (!timed) {
    const text = plainAnswer(raw.replace(/```\w*/g, '')).trim();
    return result(/^NO_SPEECH\W*$/i.test(text) ? [] : spread(text.split(/\s+/).filter(Boolean)));
  }

  const cleaned = raw.replace(/```json|```/g, '').trim();
  let list: any[] | null = null;
  try {
    const parsed = JSON.parse(cleaned.slice(cleaned.indexOf('{'), cleaned.lastIndexOf('}') + 1));
    if (Array.isArray(parsed?.words)) list = parsed.words;
  } catch {}
  if (!list) {
    // Broken JSON: read the words out of it. Never pass the raw reply on as if it were speech.
    list = salvageWords(cleaned);
    console.error('[gemini-backup] unreadable word JSON, words recovered:', list.length);
    if (!list.length) return geminiTranscribe(file, { timed: false });
  }
  const words = list
    .map((w: any) => ({ word: ` ${String(w?.word ?? '').trim()}`, start: Number(w?.start), end: Number(w?.end) }))
    .filter((w) => w.word.trim());

  // No usable times: spread the words evenly (about 2.5 words a second) so counts still work.
  const ok = words.every((w, i) => Number.isFinite(w.start) && Number.isFinite(w.end) && w.end >= w.start && (i === 0 || w.start >= words[i - 1].start));
  return result(ok ? words : spread(words.map((w) => w.word.trim())));
}
