import { randomBytes } from 'node:crypto';
import { createClient } from '@libsql/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHostedApi } from './hosted.ts';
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
