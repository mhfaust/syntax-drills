import { HarnessWorker } from '@/languages/shared/HarnessWorker';

export type BashWorker = HarnessWorker<'bash'>;

/** The Bash interpreter in a Web Worker, so code that hangs can be stopped. */
export function createBashWorker(): BashWorker {
  return new HarnessWorker(
    () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
  );
}
