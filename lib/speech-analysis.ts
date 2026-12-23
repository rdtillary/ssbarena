import type { TranscriptToken } from '@/lib/types';
import { geminiTranscribe, hasGemini } from '@/lib/gemini-backup';

const GROQ = 'https://api.groq.com/openai/v1';
const STT_MODEL = process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo';
// Nudges Whisper to keep "uh", "um" and repeated words instead of cleaning them up.
export const STT_PROMPT = 'Umm, let me think. Uh, so, the- the government, uh, it, it was, um, important.';

const FILLERS = new Set(['uh', 'um', 'umm', 'uhh', 'uhm', 'er', 'erm', 'ah', 'hmm', 'hm', 'mm', 'mmm', 'eh']);
export const PAUSE_MIN = 1.2;
const LONG_PAUSE = 3;

export type RawWord = { word: string; start: number; end: number };
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9'-]/g, '');
export const flat = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

// Groq free-tier limits are per model (about 20 requests/min and 2 hours of audio/hour each),
// so when one Whisper model is rate-limited we fall back to the other instead of failing.
const STT_MODELS = Array.from(new Set([STT_MODEL, 'whisper-large-v3-turbo', 'whisper-large-v3']));
const MAX_WAIT_MS = 12_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function retryAfterMs(res: Response) {
  const h = res.headers.get('retry-after');
  const n = h ? Number(h) : NaN;
  return Number.isFinite(n) ? n * 1000 : 5000;
}

/** True when at least one speech-to-text service (Groq, or the Gemini backup) has a key. */
export const sttConfigured = () => Boolean(process.env.GROQ_API_KEY) || hasGemini();

/**
 * Groq Whisper first; when it fails for any reason, the Gemini backup keys transcribe instead.
 * Pass timed: false when only the text matters (no pause or pace marks).
 */
export async function transcribe(file: File, apiKey: string | undefined, prompt: string = STT_PROMPT, opts: { timed?: boolean } = {}) {
  let groqError: any = null;
  if (apiKey) {
    try {
      return await transcribeGroq(file, apiKey, prompt);
    } catch (e) {
      groqError = e;
    }
  }
  if (hasGemini()) {
    try {
      return await geminiTranscribe(file, opts);
    } catch (e) {
      console.error('Gemini STT backup failed', e);
    }
  }
  throw groqError || new Error('The speech service could not be reached. Press Retry.');
}

async function transcribeGroq(file: File, apiKey: string, prompt: string) {
  const send = (model: string) => {
    const fd = new FormData();
    fd.append('file', file, file.name || 'narration.webm');
    fd.append('model', model);
    fd.append('response_format', 'verbose_json');
    fd.append('timestamp_granularities[]', 'word');
    fd.append('timestamp_granularities[]', 'segment');
    fd.append('language', 'en');
    fd.append('temperature', '0');
    fd.append('prompt', prompt);
    return fetch(`${GROQ}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: fd,
    });
  };

  let shortestWait = Infinity;
  for (let round = 0; round < 2; round++) {
    shortestWait = Infinity;
    for (const model of STT_MODELS) {
      const res = await send(model).catch(() => null);
      if (res?.ok) return res.json();
      if (!res || res.status >= 500) continue; // network blip or Groq outage: try the other model
      const body = await res.text().catch(() => '');
      console.error('Groq STT error', model, res.status, body.slice(0, 300));
      if (res.status !== 429) throw new Error(`Transcription failed (${res.status}).`);
      shortestWait = Math.min(shortestWait, retryAfterMs(res));
    }
    // Every model is rate-limited. If the limit clears within a few seconds, wait and try once more.
    if (round === 0 && !hasGemini() && shortestWait <= MAX_WAIT_MS) await sleep(shortestWait + 300);
    else break;
  }
  if (shortestWait === Infinity) throw new Error('The speech service could not be reached. Press Retry.');
  const mins = Math.ceil(shortestWait / 60_000);
  throw new Error(
    shortestWait > 90_000
      ? `Lots of aspirants are practising right now, so the free speech service is full. Your recording is saved: press Retry in about ${mins} minute${mins > 1 ? 's' : ''}.`
      : 'The free speech service is busy. Wait a few seconds and press Retry.'
  );
}

export function analyseWords(raw: RawWord[]) {
  const words = raw
    .map((w) => ({ text: w.word.trim(), n: norm(w.word), start: w.start, end: w.end }))
    .filter((w) => w.n);
  const kind: ('word' | 'filler' | 'stammer')[] = words.map(() => 'word');

  words.forEach((w, i) => {
    if (FILLERS.has(w.n)) {
      kind[i] = 'filler';
      return;
    }
    const parts = w.n.split('-').filter(Boolean);
    const cutOff = /-$/.test(w.text) && parts.length === 1 && parts[0].length <= 4;
    const fragment = parts.length >= 2 && parts[0].length <= 3 && parts.slice(1).join('').startsWith(parts[0]);
    if (cutOff || fragment) {
      kind[i] = 'stammer';
      return;
    }
    if (i > 0 && w.n === words[i - 1].n && kind[i - 1] !== 'filler') kind[i] = 'stammer';
  });
  for (let i = 3; i < words.length; i++) {
    if (words[i].n === words[i - 2].n && words[i - 1].n === words[i - 3].n && words[i].n !== words[i - 1].n) {
      if (kind[i] === 'word') kind[i] = 'stammer';
      if (kind[i - 1] === 'word') kind[i - 1] = 'stammer';
    }
  }

  const tokens: TranscriptToken[] = [];
  let pauseCount = 0;
  let longestPause = 0;
  words.forEach((w, i) => {
    const gap = i === 0 ? w.start : w.start - words[i - 1].end;
    if (gap >= (i === 0 ? 2 : PAUSE_MIN)) {
      pauseCount++;
      longestPause = Math.max(longestPause, gap);
      tokens.push({ type: 'pause', text: `${gap.toFixed(1)}s`, seconds: Number(gap.toFixed(1)) });
    }
    tokens.push({ type: kind[i], text: w.text });
  });

  return {
    tokens,
    wordCount: kind.filter((k) => k !== 'filler').length,
    fillerCount: kind.filter((k) => k === 'filler').length,
    stammerCount: kind.filter((k) => k === 'stammer').length,
    pauseCount,
    longPauses: tokens.filter((t) => t.type === 'pause' && (t.seconds || 0) >= LONG_PAUSE).length,
    longestPause: Number(longestPause.toFixed(1)),
    lastEnd: words.length ? words[words.length - 1].end : 0,
  };
}
