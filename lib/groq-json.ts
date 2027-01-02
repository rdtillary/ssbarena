/**
 * One JSON chat request to one Groq model. Groq's strict JSON mode sometimes refuses the model's own
 * answer (400 json_validate_failed); the same model is then asked once more without that mode, and the
 * caller's parser reads the {...} out of the reply.
 */
export async function groqJson(opts: {
  model: string;
  system: string;
  user: string;
  temperature: number;
  timeoutMs: number;
}): Promise<{ ok: true; text: string } | { ok: false; status: number; body: string }> {
  const ask = (strict: boolean) =>
    fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: opts.model,
        temperature: opts.temperature,
        ...(strict ? { response_format: { type: 'json_object' } } : {}),
        ...(opts.model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
        messages: [
          { role: 'system', content: opts.system },
          { role: 'user', content: opts.user },
        ],
      }),
      signal: AbortSignal.timeout(opts.timeoutMs),
    });

  for (const strict of [true, false]) {
    const res = await ask(strict);
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      if (strict && res.status === 400 && body.includes('json_validate_failed')) continue;
      return { ok: false, status: res.status, body };
    }
    const text = String((await res.json())?.choices?.[0]?.message?.content || '');
    if (isJson(text)) return { ok: true, text };
  }
  return { ok: false, status: 400, body: 'The answer was not valid JSON.' };
}

function isJson(text: string) {
  const s = text.indexOf('{');
  const e = text.lastIndexOf('}');
  if (s === -1 || e === -1) return false;
  try {
    JSON.parse(text.slice(s, e + 1));
    return true;
  } catch {
    return false;
  }
}
