import type { PyodideAPI } from 'pyodide';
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

/* Served by the serve-pyodide plugin in vite.config.ts; loaded outside the bundler. */
const PYODIDE_URL = '/pyodide/';

/* Adding a language that runs in Pyodide adds a line here. */
const installers: Record<PyodideHarness, (pyodide: PyodideAPI) => Promise<HarnessMethods>> = {
  python: async (pyodide) =>
    (await import('@/languages/python/workerHarness')).installPythonHarness(pyodide),
  sql: async (pyodide) =>
    (await import('@/languages/sql/workerHarness')).installSqlWorkerHarness(pyodide),
};

const ready: Promise<PyodideAPI> = (async () => {
  const { loadPyodide } = (await import(/* @vite-ignore */ `${PYODIDE_URL}pyodide.mjs`)) as {
    loadPyodide: (options: { indexURL: string }) => Promise<PyodideAPI>;
  };
  return loadPyodide({ indexURL: PYODIDE_URL });
})();

const installed = new Map<PyodideHarness, Promise<HarnessMethods>>();

function harness(name: PyodideHarness): Promise<HarnessMethods> {
  let methods = installed.get(name);
  if (!methods) {
    methods = ready.then(installers[name]);
    installed.set(name, methods);
  }
  return methods;
}

scope.onmessage = async (event: MessageEvent<WorkerRequest<PyodideHarness>>) => {
  const request = event.data;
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
