import {
  addMissing,
  ATTEMPTS,
  BY_LEARNER,
  OUTBOX,
  request,
  SYNC,
  SYNC_STATE,
  write,
} from '@/adapters/storage/indexeddb/database';
import type { SyncState, SyncStorage } from '@/adapters/sync/syncStorage';
import type { StoredAttempt } from '@/core/model/attemptFormat';
import type { LearnerId } from '@/core/model/ids';

/** Exists only after the synced history was deleted from another browser. */
const DELETED = 'deleted';

export class IndexedDbSyncStorage implements SyncStorage {
  private readonly db: Promise<IDBDatabase>;
  private readonly learnerId: LearnerId;

  constructor(db: Promise<IDBDatabase>, learnerId: LearnerId) {
    this.db = db;
    this.learnerId = learnerId;
  }

  async read() {
    const store = (await this.db).transaction(SYNC).objectStore(SYNC);
    const [state, deleted] = await Promise.all([
      request<SyncState | undefined>(store.get(SYNC_STATE)),
      request(store.getKey(DELETED)),
    ]);
    return { state: state ?? null, deleted: deleted !== undefined };
  }

  async start(code: string, vaultId: string): Promise<SyncState> {
    const state: SyncState = { code, vaultId, cursor: 0, syncedAt: null, rejected: [] };
    await write(await this.db, [ATTEMPTS, OUTBOX, SYNC], async (tx) => {
      const ids = await request(
        tx.objectStore(ATTEMPTS).index(BY_LEARNER).getAllKeys(this.learnerId),
      );
      tx.objectStore(OUTBOX).clear();
      for (const id of ids) {
        tx.objectStore(OUTBOX).put(true, id);
      }
      tx.objectStore(SYNC).clear();
      tx.objectStore(SYNC).put(state, SYNC_STATE);
    });
    return state;
  }

  async stop({ deleted }: { deleted: boolean }): Promise<void> {
    await write(await this.db, [OUTBOX, SYNC], (tx) => {
      tx.objectStore(OUTBOX).clear();
      tx.objectStore(SYNC).clear();
      if (deleted) {
        tx.objectStore(SYNC).put(true, DELETED);
      }
    });
  }

  async waiting(limit: number): Promise<StoredAttempt[]> {
    const tx = (await this.db).transaction([ATTEMPTS, OUTBOX]);
    const ids = await request(tx.objectStore(OUTBOX).getAllKeys(null, limit));
    return Promise.all(ids.map((id) => request<StoredAttempt>(tx.objectStore(ATTEMPTS).get(id))));
  }

  async waitingCount(): Promise<number> {
    return request((await this.db).transaction(OUTBOX).objectStore(OUTBOX).count());
  }

  async settle({
    stored,
    rejected,
  }: {
    stored: readonly string[];
    rejected: readonly string[];
  }): Promise<void> {
    await write(await this.db, [OUTBOX, SYNC], async (tx) => {
      for (const id of [...stored, ...rejected]) {
        tx.objectStore(OUTBOX).delete(id);
      }
      if (rejected.length > 0) {
        await update(tx, (state) => ({ ...state, rejected: [...state.rejected, ...rejected] }));
      }
    });
  }

  async receive(attempts: readonly StoredAttempt[], cursor: number): Promise<number> {
    return write(await this.db, [ATTEMPTS, OUTBOX, SYNC], async (tx) => {
      const added = await addMissing(tx, attempts);
      for (const { id } of attempts) {
        tx.objectStore(OUTBOX).delete(id);
      }
      await update(tx, (state) => ({ ...state, cursor }));
      return added.length;
    });
  }

  async synced(at: string): Promise<void> {
    await write(await this.db, [SYNC], (tx) => update(tx, (state) => ({ ...state, syncedAt: at })));
  }
}

async function update(tx: IDBTransaction, change: (state: SyncState) => SyncState): Promise<void> {
  const store = tx.objectStore(SYNC);
  const state = await request<SyncState | undefined>(store.get(SYNC_STATE));
  if (state) {
    store.put(change(state), SYNC_STATE);
  }
}
