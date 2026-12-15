// POST /api/draft — the only place the Gemini key is used (Vercel serverless function).
// Receives ONLY: entry id, role title, current/past flag, the member's description, follow-up answers,
// and optionally keywords from a job posting they're tailoring for.
// Never receives or logs names, contact info, organizations, dates or locations. Stores nothing.
import { timingSafeEqual } from 'node:crypto';
import { RequestSchema, parseModelOutput, LIMITS } from './_lib/schema.js';
import { callGemini, GeminiError, DEFAULT_MODEL } from './_lib/gemini.js';
import { checkEntryBullets, flagTargetKeywords } from './_lib/checkBullet.js';
import { hit } from './_lib/rateLimit.js';
import { mockDraft } from './_lib/mock.js';

const PER_VISITOR_MINUTE = 5;
const PER_VISITOR_DAY = 25;
const SITE_DAY = Number(process.env.SITE_DAILY_CAP || 400); // keep safely under the free daily limit
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

/** Logs only counts and outcomes, never request text (SPEC.md §7). */
export function logEvent(event) {
  const { status, code = '', entries = 0, ms = 0, mode = '' } = event;
  console.log(`[draft] status=${status} code=${code} entries=${entries} ms=${ms} mode=${mode}`);
}

export function allowedOrigins(env = process.env) {
  const list = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (env.VERCEL_URL) list.push(`https://${env.VERCEL_URL}`);
  if (env.VERCEL_PROJECT_PRODUCTION_URL) list.push(`https://${env.VERCEL_PROJECT_PRODUCTION_URL}`);
  if (env.VERCEL_BRANCH_URL) list.push(`https://${env.VERCEL_BRANCH_URL}`);
  return list;
}

const visitorKey = (req) => String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? 'unknown').split(',')[0].trim();

async function readBody(req) {
  if (req.body !== undefined) return typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > LIMITS.bodyBytes) throw Object.assign(new Error('too large'), { status: 413 });
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function passcodeOk(given, expected) {
  if (!expected) return true;
  const a = Buffer.from(String(given ?? '')), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res, deps = {}) {
  const env = deps.env ?? process.env;
  const fetchImpl = deps.fetch ?? fetch;
  const wait = deps.sleep ?? sleep;
  const t0 = Date.now();
  const done = (status, body, extra = {}) => { logEvent({ status, code: body.code, ms: Date.now() - t0, ...extra }); send(res, status, body); };

  if (req.method !== 'POST') return done(405, { code: 'method', message: 'Use POST.' });

  const origin = req.headers.origin;
  if (!origin || !allowedOrigins(env).includes(origin)) return done(403, { code: 'origin', message: 'Requests must come from the resume builder site.' });

  let raw;
  try { raw = await readBody(req); } catch (e) { return done(e.status ?? 400, { code: 'too_large', message: 'That request is too large.' }); }
  if (Buffer.byteLength(raw) > LIMITS.bodyBytes) return done(413, { code: 'too_large', message: 'That request is too large.' });

  let input;
  try {
    input = RequestSchema.parse(JSON.parse(raw));
  } catch {
    return done(400, { code: 'invalid', message: `Each description must be 1–${LIMITS.description} characters, up to ${LIMITS.entries} entries at a time.` });
  }
  if (!passcodeOk(input.passcode, env.CHAPTER_PASSCODE)) return done(401, { code: 'passcode', message: 'Enter your chapter passcode to use AI drafting.' });

  const who = visitorKey(req);
  const perMin = hit(`m:${who}`, { limit: PER_VISITOR_MINUTE, windowMs: 60_000 });
  if (!perMin.ok) return done(429, { code: 'visitor_minute', message: 'Slow down a sec — try again in a minute.', retryAfterSec: perMin.retryAfterSec });
  const perDay = hit(`d:${who}`, { limit: PER_VISITOR_DAY, windowMs: 86_400_000 });
  if (!perDay.ok) return done(429, { code: 'daily', message: 'AI drafting is back tomorrow, you can still write bullets by hand.' });
  const site = hit('site', { limit: SITE_DAY, windowMs: 86_400_000 });
  if (!site.ok) return done(429, { code: 'daily', message: 'AI drafting is back tomorrow, you can still write bullets by hand.' });

  const entries = input.entries; // already stripped to the allowed fields
  const ids = entries.map((e) => e.id);
  const mock = env.GEMINI_MOCK === '1';
  if (!mock && !env.GEMINI_API_KEY) return done(503, { code: 'not_configured', message: 'AI drafting isn\'t set up yet. You can still write bullets by hand.' });

  let parsed = null;
  for (let attempt = 1; attempt <= 2 && !parsed; attempt++) {
    try {
      const text = mock ? JSON.stringify(mockDraft(entries, input.targetKeywords)) : await callGemini({ entries, targetKeywords: input.targetKeywords, apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || DEFAULT_MODEL, fetchImpl });
      parsed = parseModelOutput(text, ids);
    } catch (e) {
      if (e instanceof GeminiError) {
        if (e.kind === 'daily') return done(429, { code: 'daily', message: 'AI drafting is back tomorrow, you can still write bullets by hand.' }, { entries: ids.length });
        if (e.kind === 'busy') {
          if (attempt === 2) return done(429, { code: 'busy', message: 'AI is busy — try again in a minute.' }, { entries: ids.length });
          await wait(Math.min((e.retryAfterSec ?? 3) * 1000, 5000)); // short wait, then one retry
          continue;
        }
        if (e.kind === 'blocked' || attempt === 2) return done(502, { code: 'bad_output', message: 'The AI couldn\'t draft these. Try rewording, or write bullets by hand.' }, { entries: ids.length });
        continue;
      }
      // JSON didn't parse or didn't match the schema: retry once, then a friendly error.
      if (attempt === 2) return done(502, { code: 'bad_output', message: 'The AI sent back something garbled. Try again, or write bullets by hand.' }, { entries: ids.length });
    }
  }

  const byId = new Map(entries.map((e) => [e.id, e]));
  const result = parsed.entries.map((out) => {
    const src = byId.get(out.id);
    const source = [src.role, src.description, ...src.followUps.map((f) => `${f.q} ${f.a}`)].join('\n');
    const bullets = flagTargetKeywords(checkEntryBullets(out.bullets.slice(0, 4), source), source, input.targetKeywords);
    return { id: out.id, bullets, followUpQuestions: out.followUpQuestions.slice(0, 2) };
  });
  return done(200, { entries: result }, { entries: ids.length, mode: mock ? 'mock' : 'live' });
}
