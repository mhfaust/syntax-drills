import { JavaFrame } from '@/languages/java/runner/JavaFrame';
import { javaOrigin } from '@/languages/java/runner/origins';
import { HarnessWorker } from '@/languages/shared/HarnessWorker';

export type JavaWorker = HarnessWorker<'java'>;

/** CheerpJ in a Web Worker, inside a frame that keeps it away from the app's storage. */
export function createJavaWorker(): JavaWorker {
  return new HarnessWorker(
    () => new JavaFrame(javaOrigin(location, import.meta.env.VITE_JAVA_ORIGIN)),
  );
}
