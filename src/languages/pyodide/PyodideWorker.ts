import type { HarnessName, WorkerRequest, WorkerResponse } from '@/languages/pyodide/protocol';

type Pending = { resolve: (value: unknown) => void; reject: (error: Error) => void };
type Unsent<R> = R extends { id: number } ? Omit<R, 'id'> : never;

/** The call ran longer than its limit. The worker may be stuck: `restart()` replaces it. */
export class WorkerTimeout extends Error {}

/** The worker was replaced while a call was waiting on it. Never leaves this file. */
class WorkerReplaced extends Error {}

/**
 * One Pyodide in a Web Worker, shared by every language that runs in it. The composition
 * root creates it and passes it to their runtimes.
 */
export class PyodideWorker {
  private worker: Worker | null = null;
  private loading = new Map<HarnessName, Promise<unknown>>();
  private nextId = 1;
  private pending = new Map<number, Pending>();
  private readonly createWorker: () => Worker;

  constructor(
    createWorker = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
  ) {
    this.createWorker = createWorker;
  }

  async load(harness: HarnessName): Promise<void> {
    await this.retryIfReplaced(() => this.ready(harness));
  }

  /** The time limit starts once the harness is loaded. null means no limit. */
  call(
    harness: HarnessName,
    method: string,
    args: unknown[],
    timeoutMs: number | null,
  ): Promise<unknown> {
    return this.retryIfReplaced(async () => {
      await this.ready(harness);
      return this.send({ type: 'call', harness, method, args }, timeoutMs);
    });
  }

  /**
   * Kills the worker and starts a new one with the same harnesses. Calls still waiting,
   * which may belong to another language, run again in the new worker.
   */
  restart(): void {
    const harnesses = [...this.loading.keys()];
    this.worker?.terminate();
    this.worker = null;
    this.loading.clear();
    const waiting = [...this.pending.values()];
    this.pending.clear();
    for (const call of waiting) {
      call.reject(new WorkerReplaced());
    }
    for (const harness of harnesses) {
      /* A failure here surfaces in the next call, which awaits the same promise. */
      this.ready(harness).catch(() => {});
    }
  }

  private async retryIfReplaced<T>(run: () => Promise<T>): Promise<T> {
    for (;;) {
      try {
        return await run();
      } catch (error) {
        if (!(error instanceof WorkerReplaced)) {
          throw error;
        }
      }
    }
  }

  private ready(harness: HarnessName): Promise<unknown> {
    let loading = this.loading.get(harness);
    if (!loading) {
      /* Pyodide's first load can take a while on a cold cache, so this has no timeout. */
      loading = this.send({ type: 'load', harness }, null);
      this.loading.set(harness, loading);
    }
    return loading;
  }

  private send(request: Unsent<WorkerRequest>, timeoutMs: number | null): Promise<unknown> {
    const worker = (this.worker ??= this.start());
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer =
        timeoutMs === null ? undefined : (
          setTimeout(() => {
            this.pending.delete(id);
            reject(new WorkerTimeout());
          }, timeoutMs)
        );
      this.pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      worker.postMessage({ ...request, id } as WorkerRequest);
    });
  }

  private start(): Worker {
    const worker = this.createWorker();
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => this.receive(event.data);
    return worker;
  }

  private receive(response: WorkerResponse): void {
    const pending = this.pending.get(response.id);
    if (!pending) {
      return;
    }
    this.pending.delete(response.id);
    if (response.ok) {
      pending.resolve(response.result);
    } else {
      pending.reject(new Error(response.error));
    }
  }
}
