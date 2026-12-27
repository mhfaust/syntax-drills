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
import type { Attempt } from '@/core/model/attempt';
import { isReadable, type StoredAttempt } from '@/core/model/attemptFormat';
import type { LanguageId, LearnerId } from '@/core/model/ids';
import type { AttemptStore } from '@/core/ports/stores';

/**
 * The attempt log in the browser's IndexedDB. While sync is on, everything added here also goes
 * in the outbox, in the same transaction, so nothing can be saved without being sent later.
 */
export class IndexedDbAttemptStore implements AttemptStore {
  private readonly db: Promise<IDBDatabase>;

  constructor(db: Promise<IDBDatabase>) {
    this.db = db;
  }

  async add(attempt: Attempt): Promise<void> {
    await write(await this.db, [ATTEMPTS, OUTBOX, SYNC], async (tx) => {
      await request(tx.objectStore(ATTEMPTS).add(attempt));
      await putInOutbox(tx, [attempt.id]);
    });
  }

  async addMissing(attempts: readonly StoredAttempt[]): Promise<number> {
    return write(await this.db, [ATTEMPTS, OUTBOX, SYNC], async (tx) => {
      const added = await addMissing(tx, attempts);
      await putInOutbox(tx, added);
      return added.length;
    });
  }

  async list(learnerId: LearnerId, languageId: LanguageId): Promise<Attempt[]> {
    return (await this.listAll(learnerId)).filter((a) => a.languageId === languageId);
  }

  async listAll(learnerId: LearnerId): Promise<Attempt[]> {
    const db = await this.db;
    const attempts = await request<StoredAttempt[]>(
      db.transaction(ATTEMPTS).objectStore(ATTEMPTS).index(BY_LEARNER).getAll(learnerId),
    );
    /* ULIDs sort by creation time; startedAt breaks ties from imported data. */
    return attempts
      .filter(isReadable)
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt) || a.id.localeCompare(b.id));
  }
}

async function putInOutbox(tx: IDBTransaction, ids: readonly string[]): Promise<void> {
  if ((await request(tx.objectStore(SYNC).getKey(SYNC_STATE))) !== undefined) {
    for (const id of ids) {
      tx.objectStore(OUTBOX).put(true, id);
    }
  }
}
