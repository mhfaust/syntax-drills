import { createClient, type Client } from '@libsql/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFeedbackApi, LIMITS } from './feedbackApi.ts';
import { createFeedbackStore, type FeedbackStore } from './feedbackStore.ts';

const app = { commit: '37af2b0', browser: 'Firefox 146' };
const idea = { kind: 'idea', message: 'Add Go', app };
const exercise = {
  templateId: 'python/filter',
  seed: 12345,
  scaffold: 'compose',
  contentVersion: 1,
  outcome: 'fail',
  code: 'print(1)',
  graderMessage: 'Expected 2',
};
const report = { kind: 'rejected-answer', app, exercise };

let client: Client;
let store: FeedbackStore;
let today: string;

beforeEach(async () => {
  client = createClient({ url: ':memory:' });
  store = await createFeedbackStore(client);
  today = '2027-01-05';
});

afterEach(() => {
  client.close();
  vi.restoreAllMocks();
});

type Options = {
  limits?: { perDay?: number; total?: number };
  url?: string;
  method?: string;
  type?: string;
};

async function send(body: unknown, options: Options = {}) {
  const { limits, url = 'http://localhost/api/v1/feedback', method = 'POST' } = options;
  const api = createFeedbackApi({
    store,
    isAppHost: (hostname) => hostname === 'localhost',
    now: () => new Date(`${today}T23:59:00Z`),
    ...(limits && { limits }),
  });
  const response = await api(
    new Request(url, {
      method,
      headers: { 'Content-Type': options.type ?? 'application/json' },
      ...(method !== 'GET' && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    }),
  );
  return { status: response.status, body: await response.json() };
}

const failure = (status: number, code: string) => ({ status, body: { error: { code } } });

describe('sending feedback', () => {
  it('saves a message and gives its reference', async () => {
    const { status, body } = await send({ ...idea, message: '  Add Go\n', contact: 'a@b.example' });
    expect(status).toBe(200);
    expect(body.reference).toMatch(/^F-[0-9A-HJKMNP-TV-Z]{8}$/);
    expect(await store.find(body.reference)).toEqual({
      reference: body.reference,
      createdOn: '2027-01-05',
      kind: 'idea',
      message: 'Add Go',
      contact: 'a@b.example',
      details: JSON.stringify({ app }),
      done: false,
    });
  });

  it('saves a report with its exercise, and needs no message for it', async () => {
    const { body } = await send(report);
    const saved = await store.find(body.reference);
    expect(saved).toMatchObject({ message: '', contact: null });
    expect(JSON.parse(saved!.details)).toEqual({ app, exercise });
  });

  it('accepts a report without the code', async () => {
    const { code: _code, graderMessage: _message, ...rest } = exercise;
    expect((await send({ ...report, exercise: rest })).status).toBe(200);
  });

  it.each<[string, unknown]>([
    ['no message', { ...idea, message: ' \n' }],
    ['an unknown kind', { ...idea, kind: 'spam' }],
    ['a report without its exercise', { kind: 'rejected-answer', app }],
    ['an exercise with an idea', { ...idea, exercise }],
    /* The grader's message can quote the code. */
    [
      'the grader’s message without the code',
      { ...report, exercise: { ...exercise, code: undefined } },
    ],
    ['something that could say who sent it', { ...idea, learnerId: 'local' }],
    ['the same inside the exercise', { ...report, exercise: { ...exercise, attemptId: 'x' } }],
    ['a full user agent as the commit', { ...idea, app: { ...app, commit: 'Mozilla/5.0' } }],
    ['something that isn’t JSON', '{'],
  ])('refuses %s', async (_, body) => {
    expect(await send(body)).toMatchObject(failure(400, 'invalid'));
    expect(await store.open()).toEqual([]);
  });

  it.each<[string, (chars: number) => unknown, number]>([
    ['message', (n) => ({ ...idea, message: 'x'.repeat(n) }), LIMITS.messageChars],
    ['contact', (n) => ({ ...idea, contact: 'x'.repeat(n) }), LIMITS.contactChars],
    [
      'code',
      (n) => ({ ...report, exercise: { ...exercise, code: 'x'.repeat(n) } }),
      LIMITS.codeChars,
    ],
  ])('limits the length of the %s', async (_, make, limit) => {
    expect((await send(make(limit))).status).toBe(200);
    expect(await send(make(limit + 1))).toMatchObject(failure(413, 'too_large'));
  });

  it('has room for every field at its longest, in any alphabet', async () => {
    const long = {
      ...report,
      message: '語'.repeat(LIMITS.messageChars),
      contact: '語'.repeat(LIMITS.contactChars),
      exercise: {
        ...exercise,
        code: '語'.repeat(LIMITS.codeChars),
        graderMessage: '語'.repeat(LIMITS.codeChars),
      },
    };
    expect((await send(long)).status).toBe(200);
  });

  it('refuses a request that is too large before reading it all', async () => {
    const huge = JSON.stringify({ ...idea, message: 'x'.repeat(LIMITS.requestBytes) });
    expect(await send(huge)).toMatchObject(failure(413, 'too_large'));
  });

  it('answers only at the app’s address, and only to sending', async () => {
    const url = 'http://127.0.0.1/api/v1/feedback';
    expect(await send(idea, { url })).toMatchObject(failure(403, 'wrong_address'));
    expect(await send(idea, { method: 'GET' })).toMatchObject(failure(404, 'not_found'));
  });

  it('refuses what another site could send without asking', async () => {
    expect(await send(idea, { type: 'text/plain' })).toMatchObject(failure(415, 'invalid'));
  });

  it('does not log the message when saving fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(store, 'add').mockRejectedValue(new Error('offline'));
    expect(await send({ ...idea, message: 'secret' })).toMatchObject(failure(500, 'internal'));
    expect(log).toHaveBeenCalledOnce();
    expect(log.mock.calls.flat().map(String).join()).not.toContain('secret');
  });
});

describe('limits for everyone together', () => {
  it('stops at the day’s limit, until the next day', async () => {
    const limits = { perDay: 2 };
    /* At the same time, so they compete for the last places. */
    const sent = await Promise.all([1, 2, 3, 4].map(() => send(idea, { limits })));
    expect(sent.map(({ status }) => status).sort()).toEqual([200, 200, 429, 429]);
    today = '2027-01-06';
    expect((await send(idea, { limits })).status).toBe(200);
  });

  it('stops at the total', async () => {
    const limits = { total: 1 };
    await send(idea, { limits });
    today = '2027-01-06';
    expect(await send(idea, { limits })).toMatchObject(failure(429, 'full'));
  });
});

describe('keeping feedback', () => {
  it('deletes what is over a year old when something new arrives', async () => {
    const old = (await send(idea)).body.reference;
    today = '2028-01-05';
    await send(idea);
    expect(await store.find(old)).toBeDefined();
    today = '2028-01-06';
    await send(idea);
    expect(await store.find(old)).toBeUndefined();
  });

  it('deletes it when asked to, too', async () => {
    const old = (await send(idea)).body.reference;
    await store.deleteOld('2028-01-06');
    expect(await store.find(old)).toBeUndefined();
  });

  it('erases contact details when a message is closed', async () => {
    const { reference } = (await send({ ...idea, contact: 'a@b.example' })).body;
    expect(await store.close(reference)).toBe(true);
    expect(await store.find(reference)).toMatchObject({ contact: null, done: true });
    expect(await store.open()).toEqual([]);
  });

  it('erases one message and no other', async () => {
    const first = (await send(idea)).body.reference;
    const second = (await send(idea)).body.reference;
    expect(await store.erase(first)).toBe(true);
    expect(await store.erase(first)).toBe(false);
    expect((await store.open()).map((f) => f.reference)).toEqual([second]);
  });

  it('lists the newest first', async () => {
    const references: string[] = [];
    for (const day of ['2027-01-05', '2027-01-07', '2027-01-07']) {
      today = day;
      references.push((await send(idea)).body.reference);
    }
    expect((await store.open()).map((f) => f.reference)).toEqual(references.reverse());
  });
});
