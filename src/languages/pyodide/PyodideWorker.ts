import { HarnessWorker } from '@/languages/shared/HarnessWorker';

/** The harnesses the Pyodide worker can host, one per language that runs in it. */
export type PyodideHarness = 'python' | 'sql';

/**
 * One Pyodide in a Web Worker, shared by every language that runs in it. The composition
 * root creates it and passes it to their runtimes.
 */
export type PyodideWorker = HarnessWorker<PyodideHarness>;

export function createPyodideWorker(): PyodideWorker {
  return new HarnessWorker(
    () => new Worker(new URL('./workerPyodide.ts', import.meta.url), { type: 'module' }),
  );
}
