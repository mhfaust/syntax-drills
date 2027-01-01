/*
 * The one place where implementations are chosen and wired to ports. Swapping storage
 * for a cloud API, local identity for OAuth, or adding a language happens here.
 */
import { createFeedback } from '@/adapters/feedback/createFeedback';
import { LocalIdentity } from '@/adapters/identity/LocalIdentity';
import { openDatabase } from '@/adapters/storage/indexeddb/database';
import { IndexedDbAttemptStore } from '@/adapters/storage/indexeddb/IndexedDbAttemptStore';
import { IndexedDbSyncStorage } from '@/adapters/storage/indexeddb/IndexedDbSyncStorage';
import { createSync } from '@/adapters/sync/createSync';
import { createLanguages } from '@/app/languages';
import type { SharedServices } from '@/app/services';
import { createEventBus, type EventBus } from '@/core/events';
import { systemClock } from '@/core/ports/clock';
import type { Sync } from '@/core/ports/sync';
import { createPyodideWorker } from '@/languages/pyodide/PyodideWorker';

type Options = {
  /** Called with true while other tabs with an old version keep the database from opening. */
  onBlocked(blocked: boolean): void;
};

export async function createServices({ onBlocked }: Options): Promise<SharedServices> {
  /* Shared by every language that runs in Pyodide. It starts when one of them loads. */
  const pyodide = createPyodideWorker();

  const learner = await new LocalIdentity().current();
  const events = createEventBus();
  const db = openDatabase({ onBlocked });
  const sync = createSync({
    storage: new IndexedDbSyncStorage(db, learner.id),
    learnerId: learner.id,
    clock: systemClock,
    fetch: (...args) => fetch(...args),
    exclusively: (work) => navigator.locks.request('syntax-drills-sync', work),
  });
  syncAutomatically(sync, events);

  return {
    learner,
    attempts: new IndexedDbAttemptStore(db),
    sync,
    feedback: createFeedback((...args) => fetch(...args)),
    events,
    clock: systemClock,
    /* Imported dynamically, so opening one language doesn't download the others. */
    languages: createLanguages({
      python: {
        name: 'Python',
        load: async () => (await import('@/languages/python/pythonLanguage')).createPython(pyodide),
      },
      java: {
        name: 'Java',
        load: async () => (await import('@/languages/java/javaLanguage')).createJava(),
      },
      sql: {
        name: 'SQL',
        load: async () => (await import('@/languages/sql/sqlLanguage')).createSql(pyodide),
      },
      bash: {
        name: 'Bash',
        load: async () => (await import('@/languages/bash/bashLanguage')).createBash(),
      },
      javascript: {
        name: 'JavaScript',
        load: async () => (await import('@/languages/javascript/jsLanguage')).createJavaScript(),
      },
      typescript: {
        name: 'TypeScript',
        load: async () => (await import('@/languages/typescript/tsLanguage')).createTypeScript(),
      },
      node: {
        name: 'Node.js',
        load: async () => (await import('@/languages/node/nodeLanguage')).createNode(),
      },
    }),
  };
}

/** Coming back to the app syncs, but not more often than this. */
const MIN_GAP_MS = 30_000;

/** While sync is off, none of this contacts the server. */
function syncAutomatically(sync: Sync, events: EventBus): void {
  let syncedAt = -Infinity;
  const syncNow = () => {
    syncedAt = performance.now();
    void sync.syncNow();
  };
  syncNow();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && performance.now() - syncedAt > MIN_GAP_MS) {
      syncNow();
    }
  });
  window.addEventListener('online', syncNow);
  events.on('attempt.recorded', () => void sync.push());
  events.on('session.completed', syncNow);
}
