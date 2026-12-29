import { HarnessWorker } from '@/languages/shared/HarnessWorker';

export type TsWorker = HarnessWorker<'typescript'>;

/** A Web Worker for the learner's TypeScript, so code that hangs can be stopped. */
export function createTsWorker(): TsWorker {
  return new HarnessWorker(
    () => new Worker(new URL('./workerTs.ts', import.meta.url), { type: 'module' }),
  );
}
