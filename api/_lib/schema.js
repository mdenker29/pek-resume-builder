// Request and response shapes for /api/draft, validated with zod (a small schema-checking library).
import { z } from 'zod';

export const LIMITS = { entries: 15, description: 1200, role: 120, followUps: 4, followUpText: 300, keywords: 15, keyword: 40, bodyBytes: 32_000 };

// Only these fields are accepted; zod drops anything else (names, emails, organizations never get through).
export const RequestSchema = z.object({
  entries: z.array(z.object({
    id: z.string().min(1).max(40).regex(/^[\w-]+$/),
    role: z.string().max(LIMITS.role).default(''),
    isCurrent: z.boolean(),
    description: z.string().trim().min(1).max(LIMITS.description),
    followUps: z.array(z.object({
      q: z.string().max(LIMITS.followUpText),
      a: z.string().max(LIMITS.followUpText),
    })).max(LIMITS.followUps).default([]),
  })).min(1).max(LIMITS.entries),
  // Words from a job posting the member is tailoring for (optional). Only the keywords, never the posting itself.
  targetKeywords: z.array(z.string().trim().min(1).max(LIMITS.keyword).regex(/^[\w &/+#.'’-]+$/)).max(LIMITS.keywords).optional(),
  passcode: z.string().max(100).optional(),
});

export const ModelOutputSchema = z.object({
  entries: z.array(z.object({
    id: z.string(),
    bullets: z.array(z.object({
      text: z.string().min(3).max(300),
      flagged: z.boolean(),
      flagNote: z.string().max(300).default(''),
    })).max(4),
    followUpQuestions: z.array(z.string().max(200)).max(2).default([]),
  })),
});

/** Same shape, in the format Gemini's structured-output mode expects (responseSchema). */
export const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    entries: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          bullets: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: { text: { type: 'STRING' }, flagged: { type: 'BOOLEAN' }, flagNote: { type: 'STRING' } },
              required: ['text', 'flagged', 'flagNote'],
              propertyOrdering: ['text', 'flagged', 'flagNote'],
            },
          },
          followUpQuestions: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['id', 'bullets', 'followUpQuestions'],
        propertyOrdering: ['id', 'bullets', 'followUpQuestions'],
      },
    },
  },
  required: ['entries'],
};

/** Parses the model's text and checks it covers every requested id. Throws on any problem. */
export function parseModelOutput(text, requestedIds) {
  const data = ModelOutputSchema.parse(JSON.parse(text));
  const got = new Set(data.entries.map((e) => e.id));
  const missing = requestedIds.filter((id) => !got.has(id));
  if (missing.length) throw new Error(`model skipped ${missing.length} entr${missing.length === 1 ? 'y' : 'ies'}`);
  data.entries = data.entries.filter((e) => requestedIds.includes(e.id));
  return data;
}
