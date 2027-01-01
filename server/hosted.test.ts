import { randomBytes } from 'node:crypto';
import { createClient } from '@libsql/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFeedbackStore } from './feedbackStore.ts';
import { createHostedApi, createHostedFeedback } from './hosted.ts';
import { createSqlVaultStore } from './sqlVaultStore.ts';

const env = {
  VITE_APP_ORIGIN: 'https://drills.example',
  TURSO_DATABASE_URL: 'libsql://db.example',
  TURSO_AUTH_TOKEN: 'secret',
};
const authorization = `Bearer ${randomBytes(32).toString('base64url')}`;
const createVault = (origin = 'https://drills.example') =>
  new Request(`${origin}/api/v1/vault`, {
    method: 'POST',
    headers: { Authorization: authorization },
  });

const openMemory = () => createSqlVaultStore(createClient({ url: ':memory:' }));

afterEach(() => vi.restoreAllMocks());

describe('the hosted API', () => {
  it('answers at the app’s address only', async () => {
    const api = createHostedApi(env, openMemory);
    expect((await api(createVault())).status).toBe(200);
    expect((await api(createVault('https://java.example'))).status).toBe(403);
    expect((await api(createVault('https://drills-preview.example'))).status).toBe(403);
  });

  it('opens the database once', async () => {
    const open = vi.fn(openMemory);
    const api = createHostedApi(env, open);
    await Promise.all([api(createVault()), api(createVault())]);
    await api(createVault());
    expect(open.mock.calls).toEqual([['libsql://db.example', 'secret']]);
  });

  it('tries again after the database could not be opened', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const open = vi.fn(openMemory).mockRejectedValueOnce(new Error('offline'));
    const api = createHostedApi(env, open);
    expect((await api(createVault())).status).toBe(503);
    expect((await api(createVault())).status).toBe(200);
  });

  it.each(Object.keys(env))('is unavailable without %s', async (name) => {
    const open = vi.fn(openMemory);
    const response = await createHostedApi({ ...env, [name]: undefined }, open)(createVault());
    expect(response.status).toBe(503);
    expect(open).not.toHaveBeenCalled();
  });
});

describe('hosted feedback', () => {
  const feedbackEnv = {
    VITE_APP_ORIGIN: 'https://drills.example',
    FEEDBACK_DATABASE_URL: 'libsql://feedback.example',
    FEEDBACK_AUTH_TOKEN: 'another secret',
  };
  const openFeedback = () => createFeedbackStore(createClient({ url: ':memory:' }));
  const message = () =>
    new Request('https://drills.example/api/v1/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'idea',
        message: 'Add Go',
        app: { commit: 'dev', browser: 'Firefox 146' },
      }),
    });

  it('opens its own database, not the one for sync', async () => {
    const open = vi.fn(openFeedback);
    const api = createHostedFeedback({ ...env, ...feedbackEnv }, open);
    expect((await api(message())).status).toBe(200);
    expect(open.mock.calls).toEqual([['libsql://feedback.example', 'another secret']]);
  });

  it.each(Object.keys(feedbackEnv))('is unavailable without %s', async (name) => {
    const open = vi.fn(openFeedback);
    const api = createHostedFeedback({ ...env, ...feedbackEnv, [name]: undefined }, open);
    expect((await api(message())).status).toBe(503);
    expect(open).not.toHaveBeenCalled();
  });
});
