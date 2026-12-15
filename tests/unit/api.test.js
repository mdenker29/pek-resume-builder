// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Readable } from 'node:stream';
import handler from '../../api/draft.js';
import { SYSTEM_PROMPT } from '../../api/_lib/prompt.js';
import { classify429 } from '../../api/_lib/gemini.js';
import { resetLimits } from '../../api/_lib/rateLimit.js';

const ORIGIN = 'https://pek.example.app';
const ENV = { GEMINI_API_KEY: 'test-key-not-real', ALLOWED_ORIGINS: ORIGIN };
const entry = { id: 'e1', role: 'Scholarship Committee Member', isCurrent: false, description: 'I organized weekly study sessions before midterms. Usually 15 people came.', followUps: [] };

function makeReq(body, { origin = ORIGIN, method = 'POST', ip = '1.2.3.4' } = {}) {
  const req = Readable.from([Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))]);
  req.method = method;
  req.headers = { 'x-forwarded-for': ip, 'content-type': 'application/json', ...(origin ? { origin } : {}) };
  return req;
}
function makeRes() {
  return {
    statusCode: 0, headers: {}, body: '',
    setHeader(k, v) { this.headers[k] = v; },
    end(b) { this.body = b; },
    get json() { return JSON.parse(this.body); },
  };
}
const geminiOk = (payload) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(payload) }] } }] }) });
const good = { entries: [{ id: 'e1', bullets: [
  { text: 'Organized weekly study sessions for 15 chapter members before midterms', flagged: false, flagNote: '' },
  { text: 'Led review sessions for 40 members', flagged: false, flagNote: '' },
], followUpQuestions: ['Did grades improve?'] }] };

async function call(body, opts = {}, deps = {}) {
  const res = makeRes();
  await handler(makeReq(body, opts), res, { env: ENV, sleep: async () => {}, ...deps });
  return res;
}

beforeEach(() => resetLimits());

describe('/api/draft', () => {
  it('drafts, and code-flags invented numbers and claims the model did not flag', async () => {
    const fetch = vi.fn(async () => geminiOk(good));
    const res = await call({ entries: [entry] }, {}, { fetch });
    expect(res.statusCode).toBe(200);
    const [b1, b2] = res.json.entries[0].bullets;
    expect(b1.flagged).toBe(false); // "15" was in the description
    expect(b2.flagged).toBe(true); // "Led" and "40" were not
    expect(b2.flagNote).toMatch(/'Led'/);
    expect(b2.flagNote).toMatch(/'40'/);
    expect(res.json.entries[0].followUpQuestions).toEqual(['Did grades improve?']);
  });

  it('never sends contact info to Gemini, even if the client sends it', async () => {
    const fetch = vi.fn(async () => geminiOk(good));
    await call({ entries: [{ ...entry, organization: 'Secret Org', email: 'sam@umich.edu', name: 'Sam Lee', phone: '555-201-7788' }], name: 'Sam Lee' }, {}, { fetch });
    const sent = fetch.mock.calls[0][1].body;
    for (const s of ['Secret Org', 'sam@umich.edu', 'Sam Lee', '555-201-7788']) expect(sent).not.toContain(s);
    expect(sent).toContain('weekly study sessions'); // the description does go
    expect(fetch.mock.calls[0][1].headers['x-goog-api-key']).toBe('test-key-not-real'); // key only in a server-side header
  });

  it('rejects other origins, wrong methods, and oversized input', async () => {
    expect((await call({ entries: [entry] }, { origin: 'https://evil.example' })).statusCode).toBe(403);
    expect((await call({ entries: [entry] }, { origin: null })).statusCode).toBe(403);
    expect((await call({ entries: [entry] }, { method: 'GET' })).statusCode).toBe(405);
    expect((await call({ entries: [{ ...entry, description: 'x'.repeat(1201) }] })).statusCode).toBe(400);
    expect((await call({ entries: Array.from({ length: 16 }, (_, i) => ({ ...entry, id: `e${i}` })) })).statusCode).toBe(400);
    expect((await call('x'.repeat(40_000))).statusCode).toBe(413);
  });

  it('retries once on a per-minute 429, then says "AI is busy"', async () => {
    const r429 = { ok: false, status: 429, json: async () => ({ error: { details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '2s' }] } }) };
    const fetch = vi.fn(async () => r429);
    const sleep = vi.fn(async () => {});
    const res = await call({ entries: [entry] }, {}, { fetch, sleep });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(2000);
    expect(res.statusCode).toBe(429);
    expect(res.json).toMatchObject({ code: 'busy', message: 'AI is busy — try again in a minute.' });
  });

  it('a per-minute 429 that clears on retry still succeeds', async () => {
    const r429 = { ok: false, status: 429, json: async () => ({}) };
    const fetch = vi.fn().mockResolvedValueOnce(r429).mockResolvedValueOnce(geminiOk(good));
    expect((await call({ entries: [entry] }, {}, { fetch })).statusCode).toBe(200);
  });

  it('a daily-quota 429 is not retried and says "back tomorrow"', async () => {
    const daily = { ok: false, status: 429, json: async () => ({ error: { details: [{ '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }] } }) };
    const fetch = vi.fn(async () => daily);
    const res = await call({ entries: [entry] }, {}, { fetch });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(res.json).toMatchObject({ code: 'daily', message: 'AI drafting is back tomorrow, you can still write bullets by hand.' });
  });

  it('retries once on garbled JSON, then gives a friendly error', async () => {
    const garbled = { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: '{not json' }] } }] }) };
    const fetch = vi.fn(async () => garbled);
    const res = await call({ entries: [entry] }, {}, { fetch });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(res.statusCode).toBe(502);
    expect(res.json.code).toBe('bad_output');
    const fetch2 = vi.fn().mockResolvedValueOnce(garbled).mockResolvedValueOnce(geminiOk(good));
    expect((await call({ entries: [entry] }, {}, { fetch: fetch2 })).statusCode).toBe(200);
  });

  it('rate-limits each visitor', async () => {
    const fetch = vi.fn(async () => geminiOk(good));
    for (let i = 0; i < 5; i++) expect((await call({ entries: [entry] }, {}, { fetch })).statusCode).toBe(200);
    const res = await call({ entries: [entry] }, {}, { fetch });
    expect(res.statusCode).toBe(429);
    expect(res.json.code).toBe('visitor_minute');
    expect((await call({ entries: [entry] }, { ip: '9.9.9.9' }, { fetch })).statusCode).toBe(200); // another visitor is fine
  });

  it('requires the chapter passcode when one is set', async () => {
    const fetch = vi.fn(async () => geminiOk(good));
    const env = { ...ENV, CHAPTER_PASSCODE: 'phiek' };
    expect((await call({ entries: [entry] }, {}, { fetch, env })).statusCode).toBe(401);
    expect((await call({ entries: [entry], passcode: 'phiek' }, {}, { fetch, env })).statusCode).toBe(200);
  });

  it('says "not set up" instead of crashing when there is no key', async () => {
    const res = await call({ entries: [entry] }, {}, { env: { ALLOWED_ORIGINS: ORIGIN } });
    expect(res.statusCode).toBe(503);
    expect(res.json.code).toBe('not_configured');
  });

  it('logs no resume content', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    await call({ entries: [entry] }, {}, { fetch: vi.fn(async () => geminiOk(good)) });
    await call({ entries: [entry] }, {}, { fetch: vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) })) });
    const logged = [...log.mock.calls, ...err.mock.calls].flat().join(' ');
    expect(logged).toContain('[draft] status=200');
    for (const s of ['study sessions', 'Scholarship', 'midterms', 'Organized', 'Committee']) expect(logged).not.toContain(s);
    log.mockRestore(); err.mockRestore();
  });
});

describe('Gemini 429 classification', () => {
  it('per-minute vs per-day', () => {
    expect(classify429({}).kind).toBe('busy');
    expect(classify429({ error: { details: [{ violations: [{ quotaId: 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier' }] }] } }).kind).toBe('busy');
    expect(classify429({ error: { details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }] } }).kind).toBe('daily');
  });
});

describe('system prompt contains every rule from the brief', () => {
  it.each([
    ['action verb', /STRONG VERB FIRST, ALWAYS/],
    ['no weak openers', /Never start with weak openers: "Helped"/],
    ['embellish within the truth', /MAKE IT AS IMPRESSIVE AS THE TRUTH ALLOWS[\s\S]*Embellish the wording,\s+never the facts/],
    ['tense', /past tense if isCurrent\s+is false and present tense/],
    ['STAR', /STAR method/],
    ['numbers first', /Prioritize numbers/],
    ['only their facts', /Use ONLY facts/],
    ['never invent', /NEVER invent numbers, metrics/],
    ['follow-up instead of guessing', /add a follow-up question instead/],
    ['no repetition', /never use the same action verb twice/],
    ['flag every stretch', /Flag every stretch/],
    ['flag extrapolation', /MUST set flagged=true/],
    ['one or two lines', /one line .* two lines/s],
    ['ranked', /most to least impressive/],
    ['strict JSON', /Output only JSON/],
  ])('%s', (_, re) => expect(SYSTEM_PROMPT).toMatch(re));
});

describe('/api/draft tailoring for a job', () => {
  it('passes only the keywords to Gemini and flags keywords the member never mentioned', async () => {
    const tailored = { entries: [{ id: 'e1', bullets: [
      { text: 'Organized weekly study sessions for 15 chapter members before midterms', flagged: false, flagNote: '' },
      { text: 'Coordinated peer tutoring with a focus on customer service', flagged: false, flagNote: '' },
    ], followUpQuestions: [] }] };
    const fetch = vi.fn(async () => geminiOk(tailored));
    const res = await call({ entries: [entry], targetKeywords: ['study sessions', 'customer service'] }, {}, { fetch });
    expect(res.statusCode).toBe(200);
    const sent = JSON.parse(JSON.parse(fetch.mock.calls[0][1].body).contents[0].parts[0].text);
    expect(sent.targetKeywords).toEqual(['study sessions', 'customer service']);
    const [b1, b2] = res.json.entries[0].bullets;
    expect(b1.flagged).toBe(false);
    expect(b2.flagged).toBe(true);
    expect(b2.flagNote).toMatch(/'customer service' from the job posting/);
  });

  it('rejects oversized keyword lists', async () => {
    const res = await call({ entries: [entry], targetKeywords: Array(20).fill('excel') });
    expect(res.statusCode).toBe(400);
  });

  it('the mock model also gets flagged when it adds a keyword', async () => {
    const res = await call({ entries: [entry], targetKeywords: ['phlebotomy'] }, {}, { env: { ...ENV, GEMINI_MOCK: '1' } });
    const notes = res.json.entries[0].bullets.map((b) => b.flagNote).join(' ');
    expect(notes).toMatch(/'phlebotomy' from the job posting/);
  });
});
