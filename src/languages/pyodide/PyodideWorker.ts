import stdlibUrl from 'pyodide/python_stdlib.zip?url';
import wasmUrl from 'pyodide/pyodide.asm.wasm?url';
import type { PyodideFiles, PyodideFilesMessage } from '@/languages/pyodide/files';
import { HarnessWorker } from '@/languages/shared/HarnessWorker';

/** The harnesses the Pyodide worker can host, one per language that runs in it. */
export type PyodideHarness = 'python' | 'sql';

/**
 * One Pyodide in a Web Worker, shared by every language that runs in it. The composition
 * root creates it and passes it to their runtimes.
 */
export type PyodideWorker = HarnessWorker<PyodideHarness>;

export function createPyodideWorker(): PyodideWorker {
  return new HarnessWorker(() => {
    const worker = new Worker(new URL('./workerPyodide.ts', import.meta.url), { type: 'module' });
    const send = (message: PyodideFilesMessage) => worker.postMessage(message);
    pyodideFiles().then(
      (files) => send({ type: 'files', files }),
      (error: unknown) => send({ type: 'files', error: String(error) }),
    );
    return worker;
  });
}

let downloaded: Promise<PyodideFiles> | undefined;

/**
 * The worker isn't allowed to download anything, because it runs learner code, so the page does
 * it. The files are kept, so replacing a stuck worker doesn't download them again.
 */
function pyodideFiles(): Promise<PyodideFiles> {
  downloaded ??= Promise.all([download(wasmUrl), download(stdlibUrl)]).then(
    ([wasm, stdlib]) => ({ wasm, stdlib }),
    (error: unknown) => {
      /* So the next worker tries again. */
      downloaded = undefined;
      throw error;
    },
  );
  return downloaded;
}

async function download(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Couldn't download ${url}: ${response.status}`);
  }
  return response.arrayBuffer();
}
