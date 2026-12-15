// Calls the Gemini REST API with plain fetch (no SDK needed). Free tier only: no billing is ever linked,
// so running out of quota returns a 429 error instead of a charge.
import { SYSTEM_PROMPT, buildUserPrompt } from './prompt.js';
import { GEMINI_RESPONSE_SCHEMA } from './schema.js';

export const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const endpoint = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

export class GeminiError extends Error {
  constructor(kind, message, retryAfterSec) {
    super(message);
    this.kind = kind; // 'busy' (per-minute limit) | 'daily' (daily quota) | 'blocked' | 'upstream'
    this.retryAfterSec = retryAfterSec;
  }
}

/** Reads Google's 429 details: a per-day quota id means "back tomorrow"; otherwise it's a per-minute limit. */
export function classify429(body) {
  const details = body?.error?.details ?? [];
  const quotaIds = details.flatMap((d) => (d.violations ?? []).map((v) => `${v.quotaId ?? ''} ${v.quotaMetric ?? ''}`)).join(' ');
  const retry = details.find((d) => String(d['@type'] ?? '').includes('RetryInfo'))?.retryDelay;
  const retryAfterSec = retry ? Math.ceil(parseFloat(retry)) : undefined;
  const daily = /per ?day|perday|requests_per_day/i.test(quotaIds) || /per day|daily/i.test(body?.error?.message ?? '');
  return { kind: daily ? 'daily' : 'busy', retryAfterSec };
}

export async function callGemini({ entries, targetKeywords, apiKey, model = DEFAULT_MODEL, fetchImpl = fetch, timeoutMs = 25_000 }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetchImpl(endpoint(model), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: buildUserPrompt(entries, targetKeywords) }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: 'application/json',
          responseSchema: GEMINI_RESPONSE_SCHEMA,
          maxOutputTokens: 4096,
        },
      }),
    });
  } catch (e) {
    throw new GeminiError('upstream', e.name === 'AbortError' ? 'timeout' : 'network error');
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 429) {
    const body = await res.json().catch(() => ({}));
    const { kind, retryAfterSec } = classify429(body);
    throw new GeminiError(kind, 'rate limited', retryAfterSec);
  }
  if (!res.ok) throw new GeminiError('upstream', `gemini ${res.status}`);
  const data = await res.json();
  if (data.promptFeedback?.blockReason) throw new GeminiError('blocked', 'blocked');
  const cand = data.candidates?.[0];
  if (!cand || cand.finishReason === 'SAFETY') throw new GeminiError('blocked', 'no candidate');
  return (cand.content?.parts ?? []).map((p) => p.text ?? '').join('');
}
