import { loadPyodide, type PyodideAPI } from 'pyodide';
import lockFile from 'pyodide/pyodide-lock.json';
import createPyodideModule from 'pyodide/pyodide.asm.mjs';
import type { PyodideFiles, PyodideFilesMessage } from '@/languages/pyodide/files';
import type { PyodideHarness } from '@/languages/pyodide/PyodideWorker';
import type { WorkerRequest, WorkerResponse } from '@/languages/shared/workerProtocol';

/** A harness inside the worker: named functions taking and returning plain data. */
type HarnessMethods = Record<string, (...args: never[]) => unknown>;

/*
 * Runs Pyodide off the main thread, for every language that needs it. The main thread kills
 * and replaces this worker when learner code runs too long, which is the only reliable way
 * to stop an infinite loop.
 */

/* The DOM lib types `self` as Window; inside a worker it behaves like this. */
const scope = self as unknown as Worker;

/* Adding a language that runs in Pyodide adds a line here. */
const installers: Record<PyodideHarness, (pyodide: PyodideAPI) => Promise<HarnessMethods>> = {
  python: async (pyodide) =>
    (await import('@/languages/python/workerHarness')).installPythonHarness(pyodide),
  sql: async (pyodide) =>
    (await import('@/languages/sql/workerHarness')).installSqlWorkerHarness(pyodide),
};

let receiveFiles: (message: PyodideFilesMessage) => void;
const ready: Promise<PyodideAPI> = new Promise<PyodideFilesMessage>((resolve) => {
  receiveFiles = resolve;
}).then(({ files, error }) => {
  if (!files) {
    throw new Error(error);
  }
  return startPyodide(files);
});

/**
 * Pyodide normally downloads its files, but this worker's security policy blocks that (see
 * securityPolicies.ts). So its scripts are part of this file, and while it starts, `fetch`
 * gives it the files the page sent.
 */
async function startPyodide({ wasm, stdlib }: PyodideFiles): Promise<PyodideAPI> {
  const realFetch = self.fetch;
  self.fetch = async (input) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.endsWith('.wasm')) {
      return new Response(wasm, { headers: { 'Content-Type': 'application/wasm' } });
    }
    if (url.endsWith('.zip')) {
      return new Response(stdlib);
    }
    throw new Error(`Pyodide asked for a file it wasn't sent: ${url}`);
  };
  try {
    return await loadPyodide({
      createPyodideModule,
      /* Never contacted: the files are recognized by their names. */
      indexURL: '/pyodide/',
      lockFileContents: JSON.stringify(lockFile),
    });
  } finally {
    self.fetch = realFetch;
  }
}

const installed = new Map<PyodideHarness, Promise<HarnessMethods>>();

function harness(name: PyodideHarness): Promise<HarnessMethods> {
  let methods = installed.get(name);
  if (!methods) {
    methods = ready.then(installers[name]);
    installed.set(name, methods);
  }
  return methods;
}

scope.onmessage = async (
  event: MessageEvent<WorkerRequest<PyodideHarness> | PyodideFilesMessage>,
) => {
  const request = event.data;
  if (request.type === 'files') {
    receiveFiles(request);
    return;
  }
  let response: WorkerResponse;
  try {
    const methods = await harness(request.harness);
    const result =
      request.type === 'load' ? null : methods[request.method]!(...(request.args as never[]));
    response = { id: request.id, ok: true, result };
  } catch (error) {
    response = { id: request.id, ok: false, error: String(error) };
  }
  scope.postMessage(response);
};
