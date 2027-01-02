import { geminiText, hasGemini } from '@/lib/gemini-backup';
import { groqJson } from '@/lib/groq-json';
import { busyMessage } from '@/lib/busy-message';

/**
 * One JSON chat request: Groq models in order first, then the Gemini backup keys.
 * Returns the model's raw text. Throws only when every option failed.
 */
export async function groqThenGemini(opts: {
  system: string;
  user: string;
  models: (string | undefined)[];
  temperature?: number;
}): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  const models = Array.from(new Set(opts.models.filter(Boolean))) as string[];
  let lastStatus = 0;
  if (key) {
    for (const model of models) {
      let res: Awaited<ReturnType<typeof groqJson>>;
      try {
        res = await groqJson({ model, system: opts.system, user: opts.user, temperature: opts.temperature ?? 0.2, timeoutMs: 45_000 });
      } catch {
        console.error('Groq LLM unreachable or timed out on', model);
        continue;
      }
      if (res.ok) return res.text;
      lastStatus = res.status;
      console.error('Groq LLM error', model, res.status, res.body.slice(0, 300));
      if (res.status === 401) break; // bad key: another model will not help
    }
  }
  if (hasGemini()) {
    try {
      return await geminiText(opts.system, opts.user, { json: true, temperature: opts.temperature ?? 0.2 });
    } catch (e) {
      console.error('Gemini LLM backup failed', e);
    }
  }
  if (!key && !hasGemini()) throw new Error('Assessment is not set up yet. Add GROQ_API_KEY or GEMINI_API_KEYS on the server.');
  console.error('No AI service could grade this, last status', lastStatus);
  throw new Error(busyMessage('report'));
}

/** Parses the first {...} block of a model reply. */
export function parseJsonReply(text: string): any {
  const cleaned = text.replace(/```json|```/g, '').trim();
  const s = cleaned.indexOf('{');
  const e = cleaned.lastIndexOf('}');
  if (s === -1 || e === -1) throw new Error('Assessment returned no result. Press Retry.');
  return JSON.parse(cleaned.slice(s, e + 1));
}
