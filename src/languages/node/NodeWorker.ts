import { HarnessWorker } from '@/languages/shared/HarnessWorker';

export type NodeWorker = HarnessWorker<'node'>;

/** A Web Worker for the learner's Node programs, so code that hangs can be stopped. */
export function createNodeWorker(): NodeWorker {
  return new HarnessWorker(
    () => new Worker(new URL('./workerNode.ts', import.meta.url), { type: 'module' }),
  );
}
