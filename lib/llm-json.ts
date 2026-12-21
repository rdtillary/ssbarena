import { geminiText, hasGemini } from '@/lib/gemini-backup';

/**
 * One JSON chat request: Groq models in order first, then the Gemini backup keys.
 * Returns the model's raw text. Throws only when every option failed.
 */
export async function groqThenGemini(opts: {
  system: string;
  user: string;
  models: (string | undefined)[];
  temperature?: number;
  busyMessage?: string;
}): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  const models = Array.from(new Set(opts.models.filter(Boolean))) as string[];
  let lastStatus = 0;
  if (key) {
    for (const model of models) {
      let res: Response;
      try {
        res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            temperature: opts.temperature ?? 0.2,
            response_format: { type: 'json_object' },
            ...(model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
            messages: [
              { role: 'system', content: opts.system },
              { role: 'user', content: opts.user },
            ],
          }),
          signal: AbortSignal.timeout(45_000),
        });
      } catch {
        console.error('Groq LLM unreachable or timed out on', model);
        continue;
      }
      if (res.ok) {
        const data = await res.json();
        const text: string = data?.choices?.[0]?.message?.content || '';
        if (text.trim()) return text;
        continue;
      }
      lastStatus = res.status;
      console.error('Groq LLM error', model, res.status, (await res.text().catch(() => '')).slice(0, 300));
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
  throw new Error(
    opts.busyMessage ||
      (lastStatus === 429 || lastStatus === 0
        ? 'The assessment service is busy. Wait a few seconds and press Retry.'
        : `Assessment failed (${lastStatus}).`)
  );
}

/** Parses the first {...} block of a model reply. */
export function parseJsonReply(text: string): any {
  const cleaned = text.replace(/```json|```/g, '').trim();
  const s = cleaned.indexOf('{');
  const e = cleaned.lastIndexOf('}');
  if (s === -1 || e === -1) throw new Error('Assessment returned no result. Press Retry.');
  return JSON.parse(cleaned.slice(s, e + 1));
}
