import { createClient, type Client } from '@libsql/client';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSqlVaultStore } from '../../../server/sqlVaultStore.ts';
import { createSyncApi } from '../../../server/syncApi.ts';
import { DB_NAME, openDatabase } from '@/adapters/storage/indexeddb/database';
import { IndexedDbAttemptStore } from '@/adapters/storage/indexeddb/IndexedDbAttemptStore';
import { IndexedDbSyncStorage } from '@/adapters/storage/indexeddb/IndexedDbSyncStorage';
import { createSync } from '@/adapters/sync/createSync';
import { deriveKeys, seal } from '@/adapters/sync/envelope';
import { makeAttempt } from '@/core/engine/testFixtures';
import type { Attempt } from '@/core/model/attempt';
import type { SyncStatus } from '@/core/ports/sync';

/* Simulated browsers with their own IndexedDB, against the real server code. */

const at = '2026-12-26T12:00:00.000Z';
const attempt = (overrides: Partial<Attempt> = {}) =>
  makeAttempt({ templateId: 't/loop-a', ...overrides });

let client: Client;
let api: (request: Request) => Promise<Response>;

async function newServer(limits?: { vaultBytes: number }) {
  client = createClient({ url: ':memory:' });
  api = createSyncApi({
    store: await createSqlVaultStore(client),
    isAppHost: () => true,
    ...(limits && { limits }),
  });
}

beforeEach(() => newServer());
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

type Sent = { method: string; path: string; body: string };

/** Another tab of the same browser shares its `factory`. */
function browser(factory = new IDBFactory()) {
  const db = openDatabase({ factory });
  const attempts = new IndexedDbAttemptStore(db);
  const sent: Sent[] = [];
  const network = { online: true, loseReplies: false };
  const sync = createSync({
    storage: new IndexedDbSyncStorage(db, 'local'),
    learnerId: 'local',
    clock: { now: () => new Date(at) },
    async fetch(input, init) {
      if (!network.online) {
        throw new TypeError('Failed to fetch');
      }
      const path = String(input);
      sent.push({ method: init!.method!, path, body: String(init!.body ?? '') });
      const response = await api(new Request(`http://localhost${path}`, init));
      if (network.loseReplies) {
        throw new TypeError('Connection lost');
      }
      return response;
    },
    exclusively: (work) => exclusively(factory, work),
  });
  const ids = async () => (await attempts.listAll('local')).map(({ id }) => id).sort();
  return { attempts, sync, sent, network, ids, factory };
}

const locks = new WeakMap<IDBFactory, Promise<unknown>>();
function exclusively<T>(factory: IDBFactory, work: () => Promise<T>): Promise<T> {
  const result = (locks.get(factory) ?? Promise.resolve()).then(work, work);
  locks.set(
    factory,
    result.catch(() => {}),
  );
  return result;
}

function on(status: SyncStatus) {
  if (!status.on) {
    throw new Error('Sync is off');
  }
  return status;
}

/** Two browsers that share a synced history. */
async function pair() {
  const a = browser();
  const b = browser();
  const code = a.sync.newCode();
  await a.sync.turnOn(code);
  await b.sync.join(code);
  return { a, b, code };
}

describe('while sync is off', () => {
  it('sends nothing, whatever happens', async () => {
    const a = browser();
    await a.sync.syncNow();
    await a.attempts.add(attempt());
    await a.sync.push();
    await a.attempts.addMissing([attempt()]);
    a.sync.newCode();
    await a.sync.syncNow();
    expect(a.sent).toEqual([]);
    expect(a.sync.status()).toEqual({ on: false, deleted: false });
    expect(await a.sync.currentCode()).toBeNull();
  });
});

describe('two browsers', () => {
  it('end up with the same history', async () => {
    const a = browser();
    const b = browser();
    const [first, second] = [attempt(), attempt()];
    await a.attempts.add(first);
    await b.attempts.add(second);

    const code = a.sync.newCode();
    await a.sync.turnOn(code);
    expect(await b.sync.lookUp(code)).toEqual({ itemCount: 1 });
    await b.sync.join(code);
    await a.sync.syncNow();

    expect(await a.ids()).toEqual([first.id, second.id].sort());
    expect(await b.ids()).toEqual(await a.ids());
    expect(await a.attempts.listAll('local')).toContainEqual(second);
    expect(a.sync.status()).toEqual({
      on: true,
      busy: false,
      syncedAt: at,
      waiting: 0,
      problem: null,
    });
  });

  it('catch up after both practiced offline', async () => {
    const { a, b } = await pair();
    a.network.online = false;
    b.network.online = false;
    for (const each of [a, b]) {
      await each.attempts.add(attempt());
      await each.attempts.add(attempt());
      await each.sync.push();
    }
    expect(on(a.sync.status())).toMatchObject({ waiting: 2, problem: 'unreachable' });

    a.network.online = true;
    b.network.online = true;
    await a.sync.syncNow();
    await b.sync.syncNow();
    await a.sync.syncNow();
    expect(await a.ids()).toHaveLength(4);
    expect(await b.ids()).toEqual(await a.ids());
    expect(on(a.sync.status())).toMatchObject({ waiting: 0, problem: null });
  });

  it('lose nothing when the server stored a batch but its reply got lost', async () => {
    const { a, b } = await pair();
    await a.attempts.add(attempt());
    a.network.loseReplies = true;
    await a.sync.push();
    expect(on(a.sync.status()).waiting).toBe(1);
    a.network.loseReplies = false;
    await a.sync.syncNow();
    await b.sync.syncNow();
    expect(on(a.sync.status()).waiting).toBe(0);
    expect(await b.ids()).toEqual(await a.ids());
    expect((await client.execute('SELECT 1 FROM items')).rows).toHaveLength(1);
  });

  it('share a history larger than one request', async () => {
    const a = browser();
    const b = browser();
    const many = Array.from({ length: 620 }, (_, i) =>
      attempt({ finalCode: i % 5 === 0 ? 'x'.repeat(20_000) : 'x' }),
    );
    await a.attempts.addMissing(many);
    const code = a.sync.newCode();
    await a.sync.turnOn(code);
    await b.sync.join(code);
    expect(await b.ids()).toEqual(many.map(({ id }) => id).sort());
    expect(Math.max(...a.sent.map(({ body }) => body.length))).toBeLessThan(4_000_000);
    /* It only received, since it had nothing of its own. */
    expect(b.sent.filter(({ method }) => method === 'POST')).toEqual([]);
  });

  it('say when something arrived, and only then', async () => {
    const { a, b } = await pair();
    const received = vi.fn();
    b.sync.onReceived(received);
    await b.sync.syncNow();
    await b.attempts.add(attempt());
    await b.sync.syncNow();
    await b.sync.syncNow();
    expect(received).not.toHaveBeenCalled();
    await a.attempts.add(attempt());
    await a.sync.push();
    await b.sync.syncNow();
    expect(received).toHaveBeenCalledOnce();
  });
});

describe('what the server gets', () => {
  it('has nothing readable in it', async () => {
    const a = browser();
    const secret = attempt({
      id: '01KDSECRETID',
      languageId: 'python',
      skillIds: ['python/enumerate'],
      finalCode: 'my_secret_code()',
    });
    await a.attempts.add(secret);
    const code = a.sync.newCode();
    await a.sync.turnOn(code);

    const { rows } = await client.execute(
      'SELECT hex(item_id) AS id, hex(nonce) AS nonce, hex(data) AS data FROM items',
    );
    expect(rows).toHaveLength(1);
    const everything = [
      ...a.sent.map(({ path, body }) => path + body),
      ...Object.values(rows[0]!).map((hex) => Buffer.from(String(hex), 'hex').toString('latin1')),
    ].join('\n');
    expect(everything).toContain('"nonce"');
    for (const text of [secret.id, secret.startedAt, 'python', 'enumerate', 'secret', 'local']) {
      expect(everything).not.toContain(text);
    }
    expect(everything).not.toContain(code);
    expect(everything).not.toContain(code.replaceAll('-', ''));
  });
});

describe('deleting the synced history', () => {
  it('stops every browser, which keep their history and say why', async () => {
    const { a, b, code } = await pair();
    await a.attempts.add(attempt());
    await a.sync.syncNow();
    await b.sync.syncNow();
    b.network.online = false;
    await b.attempts.add(attempt());

    await a.sync.deleteSynced();
    expect(a.sync.status()).toEqual({ on: false, deleted: false });
    expect(await a.ids()).toHaveLength(1);

    /* A browser that was offline doesn't bring it back. */
    b.network.online = true;
    await b.sync.syncNow();
    expect(b.sync.status()).toEqual({ on: false, deleted: true });
    expect(await b.ids()).toHaveLength(2);
    expect((await client.execute('SELECT 1 FROM items')).rows).toEqual([]);
    await expect(b.sync.join(code)).rejects.toMatchObject({ reason: 'deleted' });

    /* It still says so after a reload, until sync is turned on again. */
    const reopened = browser(b.factory);
    await reopened.sync.syncNow();
    expect(reopened.sync.status()).toEqual({ on: false, deleted: true });
    await reopened.sync.turnOn(reopened.sync.newCode());
    await reopened.sync.stop();
    expect(reopened.sync.status()).toEqual({ on: false, deleted: false });
  });

  it('fails without changing anything if the server cannot be reached', async () => {
    const { a } = await pair();
    a.network.online = false;
    await expect(a.sync.deleteSynced()).rejects.toMatchObject({ reason: 'unreachable' });
    expect(await a.sync.currentCode()).not.toBeNull();
  });
});

describe('opening the app again', () => {
  it('knows the last status before it has reached the server', async () => {
    const { a } = await pair();
    a.network.online = false;
    await a.attempts.add(attempt());
    const reopened = browser(a.factory);
    await reopened.sync.ready();
    expect(reopened.sync.status()).toEqual({
      on: true,
      busy: false,
      syncedAt: at,
      waiting: 1,
      problem: null,
    });
    expect(reopened.sent).toEqual([]);
  });
});

describe('stopping', () => {
  it('also dismisses that the synced history was deleted', async () => {
    const { a, b } = await pair();
    await a.sync.deleteSynced();
    await b.sync.syncNow();
    expect(b.sync.status()).toEqual({ on: false, deleted: true });
    await b.sync.stop();
    expect(b.sync.status()).toEqual({ on: false, deleted: false });
  });

  it('forgets the code here and leaves the other browser syncing', async () => {
    const { a, b, code } = await pair();
    await a.sync.stop();
    expect(await a.sync.currentCode()).toBeNull();
    const before = a.sent.length;
    await a.attempts.add(attempt());
    await a.sync.syncNow();
    expect(a.sent).toHaveLength(before);

    await b.attempts.add(attempt());
    await b.sync.push();
    /* Joining again sends what was practiced meanwhile. */
    await a.sync.join(code);
    await b.sync.syncNow();
    expect(await a.ids()).toHaveLength(2);
    expect(await b.ids()).toEqual(await a.ids());
  });
});

describe('when the server lost its database', () => {
  it('asks before uploading again, and then every browser recovers', async () => {
    const { a, b } = await pair();
    await a.attempts.add(attempt());
    await a.sync.syncNow();
    await b.sync.syncNow();

    await newServer();
    await b.attempts.add(attempt());
    await b.sync.syncNow();
    expect(on(b.sync.status()).problem).toBe('missing');
    await b.sync.push();
    expect(on(b.sync.status()).problem).toBe('missing');

    await b.sync.uploadAgain();
    expect(on(b.sync.status())).toMatchObject({ problem: null, waiting: 0 });

    /* The other one still has a cursor into the old database, and notices the new vault. */
    await a.attempts.add(attempt());
    await a.sync.syncNow();
    await b.sync.syncNow();
    expect(await a.ids()).toHaveLength(3);
    expect(await b.ids()).toEqual(await a.ids());
    expect((await client.execute('SELECT 1 FROM items')).rows).toHaveLength(3);
  });
});

describe('attempts the other side cannot take', () => {
  it('keeps one that is too large here, and does not send it again', async () => {
    const { a, b } = await pair();
    const huge = attempt({ finalCode: 'x'.repeat(70_000) });
    const normal = attempt();
    await a.attempts.addMissing([huge, normal]);
    await a.sync.syncNow();
    expect(on(a.sync.status())).toMatchObject({ waiting: 0, problem: null });
    await b.sync.syncNow();
    expect(await b.ids()).toEqual([normal.id]);
    expect(await a.ids()).toHaveLength(2);
  });

  it('still receives when the synced history is full', async () => {
    await newServer({ vaultBytes: 2500 });
    const { a, b } = await pair();
    await a.attempts.add(attempt());
    await a.sync.syncNow();
    await b.attempts.addMissing([attempt(), attempt()]);
    await b.sync.syncNow();
    expect(on(b.sync.status())).toMatchObject({ problem: 'full', waiting: 2 });
    expect(await b.ids()).toHaveLength(3);
  });

  /** Puts something on the server that the app itself wouldn't. */
  async function plant(code: string, raw: object, changes: object = {}) {
    const keys = await deriveKeys(code);
    const item = { ...(await seal(raw as Attempt, keys)), ...changes };
    const response = await api(
      new Request('http://localhost/api/v1/items', {
        method: 'POST',
        headers: { Authorization: `Bearer ${keys.accessToken}` },
        body: JSON.stringify({ items: [item] }),
      }),
    );
    expect(await response.json()).toMatchObject({ stored: [item.id] });
  }

  it('skips what is not an attempt, and carries on', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { a, b, code } = await pair();
    await plant(code, { id: 'bad', nonsense: true });
    await a.attempts.add(attempt());
    await a.sync.push();
    await b.sync.syncNow();
    expect(on(b.sync.status()).problem).toBeNull();
    expect(await b.ids()).toHaveLength(1);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('keeps a newer attempt out of the replay, and passes it on when joining', async () => {
    const { a, code } = await pair();
    await plant(code, { v: 2, id: 'newer', shape: 'unknown' });
    await a.sync.syncNow();
    expect(on(a.sync.status()).problem).toBeNull();
    expect(await a.ids()).toEqual([]);
    await a.sync.stop();
    const c = browser();
    await a.sync.turnOn(a.sync.newCode());
    await c.sync.join((await a.sync.currentCode())!);
    expect((await client.execute('SELECT 1 FROM items')).rows).toHaveLength(2);
  });

  it('waits for an update when the encryption is newer', async () => {
    const { a, code } = await pair();
    await plant(code, attempt(), { v: 2 });
    await a.sync.syncNow();
    expect(on(a.sync.status()).problem).toBe('outdated');
    /* Still there to receive later. */
    await a.sync.syncNow();
    expect(on(a.sync.status()).problem).toBe('outdated');
  });
});

describe('starting', () => {
  it('refuses a code with a typo before contacting the server', async () => {
    const a = browser();
    await expect(a.sync.join('not a code')).rejects.toThrow('not a sync code');
    await expect(a.sync.lookUp('not a code')).rejects.toThrow('not a sync code');
    expect(a.sent).toEqual([]);
  });

  it('never creates a synced history by joining', async () => {
    const a = browser();
    await expect(a.sync.join(a.sync.newCode())).rejects.toMatchObject({ reason: 'missing' });
    await a.sync.syncNow();
    expect(a.sync.status().on).toBe(false);
  });

  it('stays off if the server cannot be reached', async () => {
    const a = browser();
    a.network.online = false;
    await expect(a.sync.turnOn(a.sync.newCode())).rejects.toMatchObject({ reason: 'unreachable' });
    expect(await a.sync.currentCode()).toBeNull();
  });

  it('counts a page that is not from the sync server as unreachable', async () => {
    api = async () => new Response('<!doctype html>', { status: 200 });
    const a = browser();
    await expect(a.sync.turnOn(a.sync.newCode())).rejects.toMatchObject({ reason: 'unreachable' });
  });
});

describe('several tabs and requests', () => {
  it('two tabs share one state and never send twice', async () => {
    const tab = browser();
    const other = browser(tab.factory);
    await tab.sync.turnOn(tab.sync.newCode());
    await tab.attempts.add(attempt());
    await other.attempts.add(attempt());
    await Promise.all([tab.sync.push(), other.sync.push(), tab.sync.push()]);
    expect(on(other.sync.status()).waiting).toBe(0);
    const batches = [...tab.sent, ...other.sent].filter(({ path }) => path === '/api/v1/items');
    expect(batches).toHaveLength(1);
  });

  it('tries again by itself, waiting longer each time', async () => {
    const { a } = await pair();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    a.network.online = false;
    await a.attempts.add(attempt());
    await a.sync.push();
    expect(vi.getTimerCount()).toBe(1);

    /* Practicing on doesn't hammer a server that is down. */
    a.network.online = true;
    const before = a.sent.length;
    await a.attempts.add(attempt());
    await a.sync.push();
    expect(a.sent).toHaveLength(before);
    expect(on(a.sync.status())).toMatchObject({ waiting: 2, problem: 'unreachable' });

    a.network.online = false;
    vi.advanceTimersByTime(30_000);
    await a.sync.push();
    vi.advanceTimersByTime(30_000);
    expect(vi.getTimerCount()).toBe(1);
    a.network.online = true;
    vi.advanceTimersByTime(30_000);
    await a.sync.push();
    expect(on(a.sync.status())).toMatchObject({ waiting: 0, problem: null });
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('the database', () => {
  function openVersion1(factory: IDBFactory): Promise<IDBDatabase> {
    return new Promise((resolve) => {
      const req = factory.open(DB_NAME, 1);
      req.onupgradeneeded = () =>
        req.result
          .createObjectStore('attempts', { keyPath: 'id' })
          .createIndex('byLearner', 'learnerId');
      req.onsuccess = () => resolve(req.result);
    });
  }

  it('keeps history from before sync, and waits for tabs that still use the old version', async () => {
    const factory = new IDBFactory();
    const old = await openVersion1(factory);
    const existing = attempt();
    await new Promise<void>((resolve) => {
      const tx = old.transaction('attempts', 'readwrite');
      tx.objectStore('attempts').add(existing);
      tx.oncomplete = () => resolve();
    });

    const blocked: boolean[] = [];
    const db = openDatabase({ factory, onBlocked: (now) => blocked.push(now) });
    await vi.waitFor(() => expect(blocked).toEqual([true]));
    old.close();
    const attempts = new IndexedDbAttemptStore(db);
    expect(await attempts.listAll('local')).toEqual([existing]);
    expect(blocked).toEqual([true, false]);
  });

  it('adds only what is missing, and does not replace what is there', async () => {
    const { attempts } = browser();
    const first = attempt({ finalCode: 'original' });
    await attempts.add(first);
    expect(await attempts.addMissing([{ ...first, finalCode: 'changed' }, attempt()])).toBe(1);
    expect((await attempts.listAll('local')).find(({ id }) => id === first.id)).toEqual(first);
    await expect(attempts.add(first)).rejects.toThrow();
  });
});
