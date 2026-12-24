/** What HarnessWorker sends to a worker, and gets back. */
export type WorkerRequest<HarnessName extends string> = { id: number; harness: HarnessName } & (
  { type: 'load' } | { type: 'call'; method: string; args: unknown[] }
);

export type WorkerResponse =
  { id: number; ok: true; result: unknown } | { id: number; ok: false; error: string };
