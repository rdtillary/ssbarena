import { geminiText, hasGemini } from '@/lib/gemini-backup';
import { OLQS, OlqReport } from '@/lib/olq';

/**
 * Sends the narration to an AI model and returns a validated 15-OLQ report.
 * The provider is picked from whichever API key is set on the server:
 *   ANTHROPIC_API_KEY  ->  Claude
 *   GEMINI_API_KEYS (comma-separated; or GEMINI_API_KEY)  ->  Gemini, the backup when Groq fails
 *   OPENAI_API_KEY  ->  OpenAI
 * Optionally set AI_MODEL to choose the model name.
 */

const SYSTEM_PROMPT = `You are a senior SSB (Services Selection Board) psychologist in India. You assess a candidate's PPDT narration against the 15 Officer Like Qualities (OLQs).

Rules:
- Score EACH of the 15 OLQs from 0 to 100 (integers). Be realistic and strict: 50-60 is average, 70+ is good, 85+ is exceptional and needs clear evidence.
- Base every score only on evidence in the narration. If a quality is not visible in the text, score it modestly (40-55) and say there was little evidence.
- Judge what the story shows: positive, practical, action-oriented hero; sensible Past-Present-Future flow; decisiveness, responsibility, cooperation and calm courage as the situation calls for. There is no correct story or preferred theme.
- remarks: one short, specific sentence per OLQ (max 22 words).
- summary: 2-3 sentences of overall feedback.
- strengths: 2-4 short bullet strings. improvements: 2-4 short, actionable strings.
- Respond with ONLY valid JSON, no markdown, in this exact shape:
{"scores":{"<OLQ>":number,...},"remarks":{"<OLQ>":"..."},"summary":"...","strengths":["..."],"improvements":["..."]}
- Use exactly these OLQ names as keys: ${OLQS.join(', ')}.`;

async function callAnthropic(system: string, user: string, maxTokens = 2500): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY as string,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.AI_MODEL || 'claude-sonnet-5-5',
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: user }],
    }),
  });
  if (!res.ok) throw new Error(`Assessment request failed (${res.status}): ${await res.text()}`);
  const data = await res.json();
  return (data.content || []).map((c: any) => c.text || '').join('');
}

async function callOpenAI(system: string, user: string): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.AI_MODEL || 'gpt-4o-mini',
      temperature: 0.3,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Assessment request failed (${res.status}): ${await res.text()}`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

// Groq retires models and rate-limits each one separately, so try the next on failure.
const GROQ_FALLBACKS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];

async function callGroq(system: string, user: string): Promise<string> {
  const preferred = process.env.GROQ_LLM_MODEL || process.env.AI_MODEL;
  const models = Array.from(new Set([preferred, ...GROQ_FALLBACKS].filter(Boolean))) as string[];
  let lastError = '';
  for (const model of models) {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        response_format: { type: 'json_object' },
        ...(model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: AbortSignal.timeout(90_000),
    }).catch((e) => {
      lastError = `Assessment request failed (${model}): ${e?.name === 'TimeoutError' ? 'timed out' : 'unreachable'}`;
      return null;
    });
    if (!res) continue;
    if (res.ok) {
      const data = await res.json();
      return data?.choices?.[0]?.message?.content || '';
    }
    lastError = `Assessment request failed (${model}, ${res.status}): ${await res.text()}`;
    console.error(lastError);
    if (res.status === 401) break; // bad key: another model will not help
  }
  throw new Error(lastError);
}

export function extractJson(text: string): any {
  const cleaned = text.replace(/```json|```/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('No result returned');
  return JSON.parse(cleaned.slice(start, end + 1));
}

/** Sends one request to whichever provider has a key set. */
export async function askAI(system: string, user: string, maxTokens?: number): Promise<string> {
  // Every provider with a key, in this order; when one fails (busy, quota, down) the next one answers.
  const chain: (() => Promise<string>)[] = [];
  if (process.env.GROQ_API_KEY) chain.push(() => callGroq(system, user));
  if (hasGemini()) chain.push(() => geminiText(system, user, { json: true, temperature: 0.3 }));
  if (process.env.ANTHROPIC_API_KEY) chain.push(() => callAnthropic(system, user, maxTokens));
  if (process.env.OPENAI_API_KEY) chain.push(() => callOpenAI(system, user));
  if (!chain.length) throw new Error('No assessment key configured on the server.');
  let lastError: any = null;
  for (const call of chain) {
    try {
      const out = await call();
      if (out && out.trim()) return out;
      lastError = new Error('Empty answer from the AI.');
    } catch (e) {
      lastError = e;
      console.error('[askAI] provider failed, trying the next one:', String((e as any)?.message || e).slice(0, 300));
    }
  }
  throw lastError;
}

export async function generateOlqReport(input: {
  scenarioTitle?: string; // not sent to the AI: titles suggest an expected theme
  transcript: string;
}): Promise<OlqReport> {
  const user = `Candidate's narration (transcript):\n"""\n${input.transcript.slice(0, 6000)}\n"""`;

  const raw = await askAI(SYSTEM_PROMPT, user);

  const parsed = extractJson(raw);

  const scores: Record<string, number> = {};
  const remarks: Record<string, string> = {};
  for (const name of OLQS) {
    const n = Number(parsed?.scores?.[name]);
    scores[name] = Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 50;
    remarks[name] = String(parsed?.remarks?.[name] ?? '').slice(0, 200);
  }

  const list = (v: any) =>
    (Array.isArray(v) ? v : []).map((s) => String(s).slice(0, 220)).filter(Boolean).slice(0, 5);

  return {
    scores,
    remarks,
    summary: String(parsed?.summary ?? '').slice(0, 800),
    strengths: list(parsed?.strengths),
    improvements: list(parsed?.improvements),
    generated_at: new Date().toISOString(),
  };
}
