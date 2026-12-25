/*
 * The one place where implementations are chosen and wired to ports. Swapping storage
 * for a cloud API, local identity for OAuth, or adding a language happens here.
 */
import { LocalIdentity } from '@/adapters/identity/LocalIdentity';
import { IndexedDbAttemptStore } from '@/adapters/storage/indexeddb/IndexedDbAttemptStore';
import { createLanguages } from '@/app/languages';
import type { SharedServices } from '@/app/services';
import { createEventBus } from '@/core/events';
import { systemClock } from '@/core/ports/clock';
import { createPyodideWorker } from '@/languages/pyodide/PyodideWorker';

export async function createServices(): Promise<SharedServices> {
  /* Shared by every language that runs in Pyodide. It starts when one of them loads. */
  const pyodide = createPyodideWorker();

  return {
    learner: await new LocalIdentity().current(),
    attempts: new IndexedDbAttemptStore(),
    events: createEventBus(),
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
    }),
  };
}
