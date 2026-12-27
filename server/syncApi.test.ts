import { createHash, randomBytes } from 'node:crypto';
import { createClient, type Client } from '@libsql/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSqlVaultStore } from './sqlVaultStore.ts';
import { createSyncApi, LIMITS } from './syncApi.ts';
import type { VaultStore } from './vaultStore.ts';

const token = () => randomBytes(32).toString('base64url');
const makeItem = (size = 100) => ({
  v: 1,
  id: randomBytes(32).toString('base64url'),
  nonce: randomBytes(12).toString('base64url'),
  data: randomBytes(size).toString('base64url'),
});
const makeItems = (count: number, size?: number) =>
  Array.from({ length: count }, () => makeItem(size));

let client: Client;
let store: VaultStore;

beforeEach(async () => {
  client = createClient({ url: ':memory:' });
  store = await createSqlVaultStore(client);
});

afterEach(() => client.close());

/** One browser's requests, all with the same token. */
function browser(accessToken: string, options: { store?: VaultStore; vaultBytes?: number } = {}) {
  const api = createSyncApi({
    store: options.store ?? store,
    isAppHost: (hostname) => hostname === 'localhost',
    ...(options.vaultBytes && { limits: { vaultBytes: options.vaultBytes } }),
  });
  async function call(method: string, path: string, body?: unknown) {
    const response = await api(
      new Request(`http://localhost/api/v1${path}`, {
        method,
        headers: { Authorization: `Bearer ${accessToken}` },
        ...(body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
      }),
    );
    const text = await response.text();
    return { status: response.status, size: text.length, body: text ? JSON.parse(text) : null };
  }
  return {
    call,
    create: () => call('POST', '/vault'),
    check: () => call('GET', '/vault'),
    remove: () => call('DELETE', '/vault'),
    send: (items: unknown[]) => call('POST', '/items', { items }),
    receive: (query = '') => call('GET', `/items${query}`),
  };
}

const failure = (status: number, code: string) => ({ status, body: { error: { code } } });

describe('vaults', () => {
  it('are created once, however often that is asked', async () => {
    const a = browser(token());
    const first = await a.create();
    expect(first).toMatchObject({ status: 200, body: { itemCount: 0 } });
    await a.send([makeItem()]);
    expect((await a.create()).body).toEqual({ vaultId: first.body.vaultId, itemCount: 1 });
    expect((await a.check()).body).toEqual({ vaultId: first.body.vaultId, itemCount: 1 });
  });

  it('are never created by checking, sending or receiving', async () => {
    const a = browser(token());
    expect(await a.check()).toMatchObject(failure(404, 'no_vault'));
    expect(await a.send([makeItem()])).toMatchObject(failure(404, 'no_vault'));
    expect(await a.receive()).toMatchObject(failure(404, 'no_vault'));
    expect(await a.remove()).toMatchObject(failure(404, 'no_vault'));
    expect(await a.check()).toMatchObject(failure(404, 'no_vault'));
  });

  it('are separate', async () => {
    const a = browser(token());
    const b = browser(token());
    await a.create();
    await b.create();
    const shared = makeItem();
    await a.send([shared, makeItem()]);
    expect((await b.receive()).body.items).toEqual([]);
    /* The same id in two vaults is two items. */
    expect((await b.send([shared])).body.stored).toEqual([shared.id]);
    await b.remove();
    expect((await a.receive()).body.items).toHaveLength(2);
  });

  it('keep only a hash of the token', async () => {
    const secret = token();
    await browser(secret).create();
    const { rows } = await client.execute('SELECT token_hash FROM vaults');
    expect(Buffer.from(rows[0]!['token_hash'] as ArrayBuffer)).toEqual(
      createHash('sha256').update(secret).digest(),
    );
  });
});

describe('deleting', () => {
  it('erases the items and tells every browser, for good', async () => {
    const secret = token();
    const a = browser(secret);
    const offline = browser(secret);
    await a.create();
    await a.send(makeItems(3));

    expect((await a.remove()).status).toBe(204);
    expect((await a.remove()).status).toBe(204);

    /* A browser that was offline can't bring the history back, even by creating the vault. */
    expect(await offline.send([makeItem()])).toMatchObject(failure(410, 'deleted'));
    expect(await offline.receive()).toMatchObject(failure(410, 'deleted'));
    expect(await offline.check()).toMatchObject(failure(410, 'deleted'));
    expect(await offline.create()).toMatchObject(failure(410, 'deleted'));

    const { rows } = await client.execute(
      'SELECT item_count, bytes, (SELECT count(*) FROM items) AS items FROM vaults',
    );
    expect({ ...rows[0] }).toMatchObject({ item_count: 0, bytes: 0, items: 0 });
  });

  it('wins over items that arrive at the same moment', async () => {
    const secret = token();
    await browser(secret).create();
    const slow = browser(secret, {
      store: {
        ...store,
        async add(vaultId, items) {
          await store.delete(vaultId);
          return store.add(vaultId, items);
        },
      },
    });
    expect(await slow.send([makeItem()])).toMatchObject(failure(410, 'deleted'));
    expect((await client.execute('SELECT 1 FROM items')).rows).toEqual([]);
  });
});

describe('sending', () => {
  it('stores an item once, keeps the first copy and confirms it every time', async () => {
    const a = browser(token());
    await a.create();
    const item = makeItem();
    await a.send([item, item]);
    const again = await a.send([{ ...makeItem(), id: item.id }, makeItem()]);
    expect(again.body.stored).toHaveLength(2);
    expect((await a.check()).body.itemCount).toBe(2);
    expect((await a.receive()).body.items[0]).toEqual(item);
  });

  it('reports bad items without failing the others', async () => {
    const a = browser(token());
    await a.create();
    const good = makeItem();
    const largest = makeItem(LIMITS.itemBytes);
    const tooLarge = makeItem(LIMITS.itemBytes + 1);
    const badNonce = { ...makeItem(), nonce: 'AAAA' };
    const badVersion = { ...makeItem(), v: 'one' };
    const noData = { ...makeItem(), data: undefined };
    const reply = await a.send([
      good,
      largest,
      tooLarge,
      badNonce,
      badVersion,
      noData,
      { ...makeItem(), id: 'short' },
    ]);
    expect(reply).toMatchObject({
      status: 200,
      body: {
        stored: [good.id, largest.id],
        rejected: [
          { id: tooLarge.id, reason: 'too_large' },
          { id: badNonce.id, reason: 'invalid' },
          { id: badVersion.id, reason: 'invalid' },
          { id: noData.id, reason: 'invalid' },
          { id: 'short', reason: 'invalid' },
        ],
      },
    });
    expect((await a.check()).body.itemCount).toBe(2);
  });

  it('refuses a request it cannot use', async () => {
    const a = browser(token());
    await a.create();
    expect(await a.call('POST', '/items', 'not json')).toMatchObject(failure(400, 'invalid'));
    expect(await a.call('POST', '/items', {})).toMatchObject(failure(400, 'invalid'));
    expect(await a.send([{ v: 1 }])).toMatchObject(failure(400, 'invalid'));
    expect(await a.send(makeItems(501))).toMatchObject(failure(413, 'too_large'));
    expect(await a.call('POST', '/items', ' '.repeat(LIMITS.requestBytes + 1))).toMatchObject(
      failure(413, 'too_large'),
    );
    expect((await a.send([])).body).toEqual({ stored: [], rejected: [] });
  });

  it('stops at a full vault, but still confirms what the vault has', async () => {
    const a = browser(token(), { vaultBytes: 250 });
    await a.create();
    const kept = makeItems(2, 100);
    await a.send(kept);
    expect(await a.send(makeItems(1, 100))).toMatchObject(failure(507, 'vault_full'));
    expect((await a.send(kept)).body.stored).toHaveLength(2);
    expect((await a.send([...kept, makeItem(50)])).body.stored).toHaveLength(3);
    expect((await a.check()).body.itemCount).toBe(3);
  });

  it('handles many requests at once', async () => {
    const a = browser(token());
    await a.create();
    const batches = Array.from({ length: 10 }, () => makeItems(20));
    const replies = await Promise.all([...batches, ...batches].map((batch) => a.send(batch)));
    expect(replies.every(({ status }) => status === 200)).toBe(true);
    expect((await a.check()).body.itemCount).toBe(200);
  });
});

describe('receiving', () => {
  it('pages through items in the order they arrived', async () => {
    const a = browser(token());
    const { vaultId } = (await a.create()).body;
    const items = makeItems(5);
    await a.send(items);

    const first = (await a.receive('?limit=2')).body;
    expect(first).toMatchObject({ vaultId, items: items.slice(0, 2), more: true });
    const second = (await a.receive(`?after=${first.next}&limit=3`)).body;
    expect(second).toMatchObject({ items: items.slice(2), more: false });

    /* Nothing new keeps the cursor, and what comes later is after it. */
    const empty = (await a.receive(`?after=${second.next}`)).body;
    expect(empty).toMatchObject({ items: [], next: second.next, more: false });
    const late = makeItem();
    await a.send([late]);
    expect((await a.receive(`?after=${empty.next}`)).body.items).toEqual([late]);
  });

  it('ends a page early to stay under the size Vercel allows', async () => {
    const a = browser(token());
    await a.create();
    const items = [...makeItems(40, LIMITS.itemBytes), ...makeItems(400, 1024)];
    for (let i = 0; i < 40; i += 20) {
      await a.send(items.slice(i, i + 20));
    }
    await a.send(items.slice(40));

    const received: unknown[] = [];
    let after = 0;
    let more = true;
    let pages = 0;
    while (more) {
      const page = await a.receive(`?after=${after}`);
      expect(page.size).toBeLessThan(LIMITS.requestBytes);
      received.push(...page.body.items);
      ({ next: after, more } = page.body);
      pages++;
    }
    expect(pages).toBe(2);
    expect(received).toEqual(items);
  });

  it.each(['?after=-1', '?after=x', '?after=', '?limit=0', '?limit=501', '?limit=1.5'])(
    'refuses %s',
    async (query) => {
      const a = browser(token());
      await a.create();
      expect(await a.receive(query)).toMatchObject(failure(400, 'invalid'));
    },
  );
});

describe('every request', () => {
  it.each(['', 'short', `${'a'.repeat(43)}!`])('needs a real token, not "%s"', async (bad) => {
    expect(await browser(bad).create()).toMatchObject(failure(401, 'no_token'));
  });

  it('is refused at the address that runs Java', async () => {
    const api = createSyncApi({ store, isAppHost: (hostname) => hostname === 'localhost' });
    const response = await api(
      new Request('http://127.0.0.1/api/v1/vault', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token()}` },
      }),
    );
    expect(response.status).toBe(403);
    expect((await client.execute('SELECT 1 FROM vaults')).rows).toEqual([]);
  });

  it('gets JSON for an unknown path or method, and is never cached or shared', async () => {
    expect(await browser(token()).call('GET', '/nothing')).toMatchObject(failure(404, 'not_found'));
    expect(await browser(token()).call('PUT', '/vault')).toMatchObject(failure(404, 'not_found'));
    const api = createSyncApi({ store, isAppHost: () => true });
    const { headers } = await api(new Request('http://localhost/api/v1/vault'));
    expect(headers.get('Cache-Control')).toBe('no-store');
    expect(headers.has('Access-Control-Allow-Origin')).toBe(false);
  });

  it('hides what went wrong inside', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = browser(token(), {
      store: { ...store, find: () => Promise.reject(new Error('secret detail')) },
    });
    const reply = await broken.check();
    expect(reply).toMatchObject(failure(500, 'internal'));
    expect(JSON.stringify(reply)).not.toContain('secret');
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
