import { HarnessWorker } from '@/languages/shared/HarnessWorker';

export type JsWorker = HarnessWorker<'javascript'>;

/** A Web Worker for the learner's JavaScript, so code that hangs can be stopped. */
export function createJsWorker(): JsWorker {
  return new HarnessWorker(
    () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
  );
}
