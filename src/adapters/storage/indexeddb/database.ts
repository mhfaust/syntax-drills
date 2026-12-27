export const DB_NAME = 'syntax-drills';
const DB_VERSION = 2;

/** The attempt log, keyed by attempt id. */
export const ATTEMPTS = 'attempts';
export const BY_LEARNER = 'byLearner';
/** Ids of attempts the sync server doesn't have yet. Empty while sync is off. */
export const OUTBOX = 'outbox';
/** What sync remembers (see IndexedDbSyncStorage.ts). */
export const SYNC = 'sync';
/** The key in SYNC that exists only while sync is on. */
export const SYNC_STATE = 'state';

type Options = {
  factory?: IDBFactory;
  /**
   * An upgrade has to wait until every tab with the old version is closed. Called with true when
   * it has to, and with false once it's done.
   */
  onBlocked?(blocked: boolean): void;
};

export function openDatabase({ factory = indexedDB, onBlocked }: Options = {}) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = factory.open(DB_NAME, DB_VERSION);
    let blocked = false;
    req.onblocked = () => {
      blocked = true;
      onBlocked?.(true);
    };
    req.onupgradeneeded = ({ oldVersion }) => {
      const db = req.result;
      if (oldVersion < 1) {
        db.createObjectStore(ATTEMPTS, { keyPath: 'id' }).createIndex(BY_LEARNER, 'learnerId');
      }
      if (oldVersion < 2) {
        db.createObjectStore(OUTBOX);
        db.createObjectStore(SYNC);
      }
    };
    req.onsuccess = () => {
      if (blocked) {
        onBlocked?.(false);
      }
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
  });
}

export function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Runs one read-write transaction: all of it happens, or none. Resolves once it's saved.
 * `work` may only wait for requests of this transaction, since it ends when it has none left.
 */
export async function write<T>(
  db: IDBDatabase,
  stores: string[],
  work: (tx: IDBTransaction) => T | Promise<T>,
): Promise<T> {
  const tx = db.transaction(stores, 'readwrite');
  const saved = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
  /* `work` fails first if one of its requests does. */
  saved.catch(() => {});
  let result: T;
  try {
    result = await work(tx);
  } catch (error) {
    try {
      tx.abort();
    } catch {
      /* The failed request already did. */
    }
    throw error;
  }
  await saved;
  return result;
}

/** Adds the attempts that aren't here yet, in a transaction, and returns their ids. */
export async function addMissing(
  tx: IDBTransaction,
  attempts: readonly { id: string }[],
): Promise<string[]> {
  const store = tx.objectStore(ATTEMPTS);
  const added: string[] = [];
  for (const attempt of attempts) {
    if ((await request(store.getKey(attempt.id))) === undefined) {
      store.add(attempt);
      added.push(attempt.id);
    }
  }
  return added;
}
