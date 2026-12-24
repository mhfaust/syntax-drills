import harnessUrl from '@/languages/java/harness/harness.jar?url';
import { HarnessWorker } from '@/languages/shared/HarnessWorker';

export type JavaWorker = HarnessWorker<'java'>;

/** CheerpJ in a Web Worker. It's a classic worker, since CheerpJ loads with importScripts. */
export function createJavaWorker(): JavaWorker {
  return new HarnessWorker(
    () =>
      new Worker(new URL('./worker.ts', import.meta.url), {
        /* The worker can't import the URL itself: a classic worker has no modules. */
        name: new URL(harnessUrl, location.href).href,
      }),
  );
}
