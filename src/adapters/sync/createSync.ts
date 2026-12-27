import { deriveKeys, ENVELOPE_VERSION, open, seal, type SyncKeys } from '@/adapters/sync/envelope';
import { createSyncApiClient, type SyncApiClient } from '@/adapters/sync/syncApiClient';
import { newSyncCode, readSyncCode } from '@/adapters/sync/syncCode';
import type { SyncState, SyncStorage } from '@/adapters/sync/syncStorage';
import { readAttempt } from '@/core/model/attemptFormat';
import type { LearnerId } from '@/core/model/ids';
import type { Clock } from '@/core/ports/clock';
import { SyncError, type Sync, type SyncStatus } from '@/core/ports/sync';

/* The server takes at most 500 items and 4 MB at once, and 64 KB for one. */
const BATCH_ITEMS = 100;
const BATCH_CHARS = 3_500_000;
const ITEM_CHARS = Math.floor((64 * 1024 * 4) / 3);

const FIRST_RETRY_MS = 30_000;
const LONGEST_RETRY_MS = 30 * 60_000;

type Options = {
  storage: SyncStorage;
  learnerId: LearnerId;
  clock: Clock;
  fetch: typeof globalThis.fetch;
  /** Runs `work` while no other tab of this browser is syncing. */
  exclusively<T>(work: () => Promise<T>): Promise<T>;
};

/** A vault this browser is using, while it holds the lock. */
type Connection = { state: SyncState; keys: SyncKeys; api: SyncApiClient };

/**
 * Attempts are only ever added, so syncing is two steps: push sends what the server doesn't have,
 * and pull receives what this browser doesn't. Everything that has to survive a closed tab is in
 * `storage`, and each step can safely be repeated.
 */
export function createSync({ storage, learnerId, clock, fetch, exclusively }: Options): Sync {
  let status: SyncStatus = { on: false, deleted: false };
  const statusListeners = new Set<() => void>();
  const receivedListeners = new Set<() => void>();

  let remembered: Promise<void> | null = null;
  let requested: 'push' | 'full' | null = null;
  let running: Promise<void> | null = null;
  let failures = 0;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  function setStatus(next: SyncStatus) {
    status = next;
    statusListeners.forEach((notify) => notify());
  }

  /** Outside the lock, which another tab may hold for as long as its request takes. */
  async function remember(): Promise<void> {
    try {
      const { state, deleted } = await storage.read();
      const { syncedAt } = state ?? {};
      setStatus(
        syncedAt === undefined ?
          { on: false, deleted }
        : {
            on: true,
            busy: false,
            syncedAt,
            waiting: await storage.waitingCount(),
            problem: null,
          },
      );
    } catch (error) {
      console.error('Sync:', error);
    }
  }

  function ready(): Promise<void> {
    remembered ??= remember();
    return remembered;
  }

  async function connect(code: string) {
    const keys = await deriveKeys(code);
    return { keys, api: createSyncApiClient(keys.accessToken, fetch) };
  }

  /* ---------------------------------------------------------------- one pass */

  function run(kind: 'push' | 'full'): Promise<void> {
    requested = requested === 'full' ? 'full' : kind;
    running ??= drain();
    return running;
  }

  /** One pass at a time. Asking during a pass adds one more after it. */
  async function drain(): Promise<void> {
    await ready();
    while (requested) {
      const kind = requested;
      requested = null;
      try {
        await exclusively(() => pass(kind));
      } catch (error) {
        console.error('Sync:', error);
      }
    }
    running = null;
  }

  async function pass(kind: 'push' | 'full'): Promise<void> {
    /* Read every time, because another tab may have changed it. */
    const { state, deleted } = await storage.read();
    if (!state) {
      clearRetry();
      setStatus({ on: false, deleted });
      return;
    }
    const before = status.on ? status.problem : null;
    const waiting = await storage.waitingCount();
    if (kind === 'push' && (waiting === 0 || retryTimer !== undefined)) {
      /* Nothing to send, or the server isn't answering and the timer will send it. */
      setStatus({ on: true, busy: false, syncedAt: state.syncedAt, waiting, problem: before });
      return;
    }
    setStatus({ on: true, busy: true, syncedAt: state.syncedAt, waiting, problem: before });

    let problem: SyncError | null = null;
    try {
      const connection: Connection = { state, ...(await connect(state.code)) };
      problem = await exchange(connection, kind);
    } catch (error) {
      problem = asSyncError(error);
    }
    if (problem?.reason === 'deleted') {
      await storage.stop({ deleted: true });
      clearRetry();
      setStatus({ on: false, deleted: true });
      return;
    }
    if (problem?.reason === 'unreachable') {
      scheduleRetry();
    } else {
      clearRetry();
    }
    if (kind === 'full' && !problem) {
      await storage.synced(clock.now().toISOString());
    }
    const after = await storage.read();
    setStatus({
      on: true,
      busy: false,
      syncedAt: after.state?.syncedAt ?? null,
      waiting: await storage.waitingCount(),
      problem: problem?.reason ?? null,
    });
  }

  /** Returns a problem that didn't stop it, if there was one. */
  async function exchange(connection: Connection, kind: 'push' | 'full') {
    /* The first time, pulling first saves sending what the server already has. */
    if (kind === 'full' && connection.state.cursor === 0) {
      await pull(connection);
      return push(connection);
    }
    const full = await push(connection);
    if (kind === 'full' && (await pull(connection)).vaultChanged) {
      return push(connection);
    }
    return full;
  }

  /* A full vault only stops sending, so that is returned and everything else is thrown. */
  async function push({ keys, api }: Connection): Promise<SyncError | null> {
    for (;;) {
      const attempts = await storage.waiting(BATCH_ITEMS);
      if (attempts.length === 0) {
        return null;
      }
      const ids = new Map<string, string>();
      const batch = [];
      const rejected = [];
      let chars = 0;
      for (const attempt of attempts) {
        const envelope = await seal(attempt, keys);
        if (envelope.data.length > ITEM_CHARS) {
          rejected.push(attempt.id);
          continue;
        }
        chars += envelope.data.length;
        if (batch.length > 0 && chars > BATCH_CHARS) {
          break;
        }
        batch.push(envelope);
        ids.set(envelope.id, attempt.id);
      }
      const stored: string[] = [];
      if (batch.length > 0) {
        try {
          const reply = await api.send(batch);
          stored.push(...reply.stored.flatMap((id) => ids.get(id) ?? []));
          rejected.push(...reply.rejected.flatMap(({ id }) => ids.get(id) ?? []));
        } catch (error) {
          if (error instanceof SyncError && error.reason === 'full') {
            return error;
          }
          throw error;
        }
      }
      if (stored.length + rejected.length === 0) {
        throw new SyncError('unreachable', 'The server ignored what it was sent');
      }
      await storage.settle({ stored, rejected });
    }
  }

  async function pull(connection: Connection): Promise<{ vaultChanged: boolean }> {
    const { keys, api } = connection;
    let vaultChanged = false;
    let received = 0;
    try {
      for (;;) {
        const page = await api.receive(connection.state.cursor);
        if (page.vaultId !== connection.state.vaultId) {
          /* It was made again, so what this browser knows about the old one means nothing. */
          connection.state = await storage.start(connection.state.code, page.vaultId);
          vaultChanged = true;
          continue;
        }
        if (page.items.some(({ v }) => v > ENVELOPE_VERSION)) {
          /* Before moving the cursor, so they're received once the app is updated. */
          throw new SyncError('outdated');
        }
        const opened = await Promise.all(
          page.items.map((item) =>
            open(item, keys).then(
              (raw) => readAttempt(raw, learnerId),
              () => null,
            ),
          ),
        );
        const attempts = opened.filter((attempt) => attempt !== null);
        if (attempts.length < opened.length) {
          console.warn(`Sync: skipped ${opened.length - attempts.length} unreadable items`);
        }
        if (page.next !== connection.state.cursor) {
          received += await storage.receive(attempts, page.next);
          connection.state = { ...connection.state, cursor: page.next };
        }
        if (!page.more) {
          return { vaultChanged };
        }
      }
    } finally {
      if (received > 0) {
        receivedListeners.forEach((notify) => notify());
      }
    }
  }

  /* ---------------------------------------------------------------- trying again */

  function scheduleRetry() {
    clearTimeout(retryTimer);
    const delay = Math.min(FIRST_RETRY_MS * 2 ** failures, LONGEST_RETRY_MS);
    failures++;
    retryTimer = setTimeout(() => void run('full'), delay);
  }

  function clearRetry() {
    clearTimeout(retryTimer);
    retryTimer = undefined;
    failures = 0;
  }

  /* ---------------------------------------------------------------- turning it on and off */

  function readable(code: string): string {
    const read = readSyncCode(code);
    if (!read) {
      throw new Error('That is not a sync code');
    }
    return read;
  }

  async function begin(code: string, how: 'createVault' | 'checkVault') {
    const read = readable(code);
    await exclusively(async () => {
      if ((await storage.read()).state) {
        throw new Error('Sync is already on');
      }
      const { api } = await connect(read);
      const { vaultId } = await api[how]();
      await storage.start(read, vaultId);
    });
    await run('full');
  }

  async function stateNow() {
    return (await storage.read()).state;
  }

  return {
    status: () => status,
    ready,
    subscribe(listener) {
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    onReceived(listener) {
      receivedListeners.add(listener);
      return () => receivedListeners.delete(listener);
    },

    newCode: newSyncCode,
    readCode: readSyncCode,
    currentCode: async () => (await stateNow())?.code ?? null,

    turnOn: (code) => begin(code, 'createVault'),
    async lookUp(code) {
      const { itemCount } = await (await connect(readable(code))).api.checkVault();
      return { itemCount };
    },
    join: (code) => begin(code, 'checkVault'),

    async stop() {
      await exclusively(() => storage.stop({ deleted: false }));
      await run('push');
    },

    async deleteSynced() {
      await exclusively(async () => {
        const state = await stateNow();
        if (state) {
          const { api } = await connect(state.code);
          await api.deleteVault().catch((error: unknown) => {
            /* Already gone. */
            if (asSyncError(error).reason !== 'missing') {
              throw error;
            }
          });
          await storage.stop({ deleted: false });
        }
      });
      await run('push');
    },

    async uploadAgain() {
      await exclusively(async () => {
        const state = await stateNow();
        if (state) {
          const { vaultId } = await (await connect(state.code)).api.createVault();
          await storage.start(state.code, vaultId);
        }
      });
      await run('full');
    },

    push: () => run('push'),
    syncNow: () => run('full'),
  };
}

function asSyncError(error: unknown): SyncError {
  if (error instanceof SyncError) {
    return error;
  }
  console.error('Sync:', error);
  return new SyncError('unreachable', String(error));
}
