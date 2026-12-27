import type { WorkerRequest, WorkerResponse } from '@/languages/shared/workerProtocol';

type Pending = { resolve: (value: unknown) => void; reject: (error: Error) => void };
type Unsent<R> = R extends { id: number } ? Omit<R, 'id'> : never;

/** The parts of a Worker used here, so something else can stand in for one (see JavaFrame). */
export interface WorkerLike {
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(message: unknown): void;
  terminate(): void;
}

/** The call ran longer than its limit. The worker may be stuck: `restart()` replaces it. */
export class WorkerTimeout extends Error {}

/** The worker was replaced while a call was waiting on it. Never leaves this file. */
class WorkerReplaced extends Error {}

/**
 * A Web Worker that runs learner code in one or more harnesses, usually one per language. A
 * stuck worker can only be stopped by replacing it, which this does without losing the calls
 * other harnesses are waiting on.
 */
export class HarnessWorker<HarnessName extends string> {
  private worker: WorkerLike | null = null;
  private loading = new Map<HarnessName, Promise<unknown>>();
  private nextId = 1;
  private pending = new Map<number, Pending>();
  private readonly createWorker: () => WorkerLike;

  constructor(createWorker: () => WorkerLike) {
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
    this.discard(new WorkerReplaced());
    for (const harness of harnesses) {
      /* A failure here surfaces in the next call, which awaits the same promise. */
      this.ready(harness).catch(() => {});
    }
  }

  /** Ends the worker and everything waiting on it. The next call starts a new one. */
  private discard(reason: Error): void {
    this.worker?.terminate();
    this.worker = null;
    this.loading.clear();
    const waiting = [...this.pending.values()];
    this.pending.clear();
    for (const call of waiting) {
      call.reject(reason);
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
      /* The first load downloads a whole language runtime, so this has no timeout. */
      const started = this.send({ type: 'load', harness }, null);
      loading = started;
      this.loading.set(harness, started);
      /* A worker that failed to load stays broken, so trying again needs a new one. */
      started.catch(() => {
        if (this.loading.get(harness) === started) {
          this.discard(new WorkerReplaced());
        }
      });
    }
    return loading;
  }

  private send(
    request: Unsent<WorkerRequest<HarnessName>>,
    timeoutMs: number | null,
  ): Promise<unknown> {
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
      worker.postMessage({ ...request, id } as WorkerRequest<HarnessName>);
    });
  }

  private start(): WorkerLike {
    const worker = this.createWorker();
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => this.receive(event.data);
    /* A worker that can't start never answers, so fail what's waiting on it. */
    worker.onerror = (event) => {
      if (this.worker === worker && this.pending.size > 0) {
        this.discard(new Error(`The worker failed: ${event.message || 'it could not start'}`));
      }
    };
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
