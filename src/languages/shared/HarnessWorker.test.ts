import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HarnessWorker, WorkerTimeout } from '@/languages/shared/HarnessWorker';
import type { WorkerRequest, WorkerResponse } from '@/languages/shared/workerProtocol';

type Harness = 'python' | 'other';

/** Answers calls with `<harness>:<method>`, except 'hang', which blocks it for good. */
class FakeWorker {
  onmessage: ((event: { data: WorkerResponse }) => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;
  requests: WorkerRequest<Harness>[] = [];
  terminated = false;
  failLoads = false;
  private stuck = false;

  postMessage(request: WorkerRequest<Harness>) {
    this.requests.push(request);
    this.stuck ||= request.type === 'call' && request.method === 'hang';
    if (this.stuck) {
      return;
    }
    const result = request.type === 'load' ? null : `${request.harness}:${request.method}`;
    queueMicrotask(() => {
      if (this.failLoads && request.type === 'load') {
        this.onmessage?.({ data: { id: request.id, ok: false, error: 'offline' } });
      } else if (!this.terminated) {
        this.onmessage?.({ data: { id: request.id, ok: true, result } });
      }
    });
  }

  terminate() {
    this.terminated = true;
  }
}

let workers: FakeWorker[];
let failLoads: boolean;
let worker: HarnessWorker<Harness>;

beforeEach(() => {
  vi.useFakeTimers();
  workers = [];
  failLoads = false;
  worker = new HarnessWorker<Harness>(() => {
    const fake = new FakeWorker();
    fake.failLoads = failLoads;
    workers.push(fake);
    return fake as unknown as Worker;
  });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('HarnessWorker', () => {
  it('starts no worker until a harness is needed', () => {
    expect(workers).toHaveLength(0);
  });

  it('runs two languages in one worker, loading each once', async () => {
    expect(await worker.call('python', 'grade', [], 100)).toBe('python:grade');
    expect(await worker.call('other', 'grade', [], 100)).toBe('other:grade');
    await worker.load('python');
    expect(workers).toHaveLength(1);
    const loads = workers[0]!.requests.filter((r) => r.type === 'load').map((r) => r.harness);
    expect(loads).toEqual(['python', 'other']);
  });

  it('times out a stuck call, and restarts with every harness that was loaded', async () => {
    await worker.load('python');
    await worker.load('other');
    const stuck = expect(worker.call('python', 'hang', [], 100)).rejects.toThrow(WorkerTimeout);
    await vi.advanceTimersByTimeAsync(100);
    await stuck;
    worker.restart();
    expect(workers[0]!.terminated).toBe(true);
    expect(workers[1]!.requests.map((r) => r.harness)).toEqual(['python', 'other']);
    expect(await worker.call('python', 'grade', [], 100)).toBe('python:grade');
  });

  it('reruns another language’s waiting call after a restart, with a fresh time limit', async () => {
    await worker.load('python');
    await worker.load('other');
    const stuck = expect(worker.call('python', 'hang', [], 100)).rejects.toThrow(WorkerTimeout);
    await vi.advanceTimersByTimeAsync(50);
    const waiting = worker.call('other', 'instantiate', [], 100);
    await vi.advanceTimersByTimeAsync(50);
    await stuck;
    worker.restart();
    expect(await waiting).toBe('other:instantiate');
  });

  it('finishes a load that was waiting when the worker was replaced', async () => {
    await worker.load('python');
    const stuck = expect(worker.call('python', 'hang', [], 100)).rejects.toThrow(WorkerTimeout);
    await vi.advanceTimersByTimeAsync(0);
    const loading = worker.load('other');
    await vi.advanceTimersByTimeAsync(100);
    await stuck;
    worker.restart();
    await expect(loading).resolves.toBeUndefined();
  });

  it('fails waiting calls when the worker breaks', async () => {
    await worker.load('python');
    const waiting = expect(worker.call('python', 'hang', [], null)).rejects.toThrow('no such file');
    await vi.advanceTimersByTimeAsync(0);
    workers[0]!.onerror!({ message: 'no such file' });
    await waiting;
  });

  it('starts a new worker for the next call after one breaks', async () => {
    await worker.load('python');
    const waiting = expect(worker.call('python', 'hang', [], null)).rejects.toThrow('no such file');
    await vi.advanceTimersByTimeAsync(0);
    workers[0]!.onerror!({ message: 'no such file' });
    await waiting;
    expect(workers[0]!.terminated).toBe(true);
    expect(await worker.call('python', 'grade', [], 100)).toBe('python:grade');
    expect(workers).toHaveLength(2);
  });

  it('tries again with a new worker after a load fails, for every language', async () => {
    failLoads = true;
    const both = [worker.load('python'), worker.load('other')];
    await expect(both[0]).rejects.toThrow('offline');
    await expect(both[1]).rejects.toThrow('offline');
    expect(workers.every((w) => w.terminated)).toBe(true);
    failLoads = false;
    expect(await worker.call('python', 'grade', [], 100)).toBe('python:grade');
    expect(await worker.call('other', 'grade', [], 100)).toBe('other:grade');
  });
});
