/** The harnesses the Pyodide worker can host, one per language that runs in it. */
export type HarnessName = 'python';

/** A harness inside the worker: named functions taking and returning plain data. */
export type HarnessMethods = Record<string, (...args: never[]) => unknown>;

export type WorkerRequest = { id: number; harness: HarnessName } & (
  { type: 'load' } | { type: 'call'; method: string; args: unknown[] }
);

export type WorkerResponse =
  { id: number; ok: true; result: unknown } | { id: number; ok: false; error: string };
