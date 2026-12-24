import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HarnessName, WorkerRequest, WorkerResponse } from '@/languages/pyodide/protocol';
import { PyodideWorker, WorkerTimeout } from '@/languages/pyodide/PyodideWorker';

/* Stands in for a second language in the same worker; only Python exists so far. */
const OTHER = 'other' as HarnessName;

/** Answers calls with `<harness>:<method>`, except 'hang', which blocks it for good. */
class FakeWorker {
  onmessage: ((event: { data: WorkerResponse }) => void) | null = null;
  requests: WorkerRequest[] = [];
  terminated = false;
  private stuck = false;

  postMessage(request: WorkerRequest) {
    this.requests.push(request);
    this.stuck ||= request.type === 'call' && request.method === 'hang';
    if (this.stuck) {
      return;
    }
    const result = request.type === 'load' ? null : `${request.harness}:${request.method}`;
    queueMicrotask(() => {
      if (!this.terminated) {
        this.onmessage?.({ data: { id: request.id, ok: true, result } });
      }
    });
  }

  terminate() {
    this.terminated = true;
  }
}

let workers: FakeWorker[];
let pyodide: PyodideWorker;

beforeEach(() => {
  vi.useFakeTimers();
  workers = [];
  pyodide = new PyodideWorker(() => {
    const worker = new FakeWorker();
    workers.push(worker);
    return worker as unknown as Worker;
  });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('PyodideWorker', () => {
  it('starts no worker until a harness is needed', () => {
    expect(workers).toHaveLength(0);
  });

  it('runs two languages in one worker, loading each once', async () => {
    expect(await pyodide.call('python', 'grade', [], 100)).toBe('python:grade');
    expect(await pyodide.call(OTHER, 'grade', [], 100)).toBe('other:grade');
    await pyodide.load('python');
    expect(workers).toHaveLength(1);
    const loads = workers[0]!.requests.filter((r) => r.type === 'load').map((r) => r.harness);
    expect(loads).toEqual(['python', OTHER]);
  });

  it('times out a stuck call, and restarts with every harness that was loaded', async () => {
    await pyodide.load('python');
    await pyodide.load(OTHER);
    const stuck = expect(pyodide.call('python', 'hang', [], 100)).rejects.toThrow(WorkerTimeout);
    await vi.advanceTimersByTimeAsync(100);
    await stuck;
    pyodide.restart();
    expect(workers[0]!.terminated).toBe(true);
    expect(workers[1]!.requests.map((r) => r.harness)).toEqual(['python', OTHER]);
    expect(await pyodide.call('python', 'grade', [], 100)).toBe('python:grade');
  });

  it('reruns another language’s waiting call after a restart, with a fresh time limit', async () => {
    await pyodide.load('python');
    await pyodide.load(OTHER);
    const stuck = expect(pyodide.call('python', 'hang', [], 100)).rejects.toThrow(WorkerTimeout);
    await vi.advanceTimersByTimeAsync(50);
    const waiting = pyodide.call(OTHER, 'instantiate', [], 100);
    await vi.advanceTimersByTimeAsync(50);
    await stuck;
    pyodide.restart();
    expect(await waiting).toBe('other:instantiate');
  });

  it('finishes a load that was waiting when the worker was replaced', async () => {
    await pyodide.load('python');
    const stuck = expect(pyodide.call('python', 'hang', [], 100)).rejects.toThrow(WorkerTimeout);
    await vi.advanceTimersByTimeAsync(0);
    const loading = pyodide.load(OTHER);
    await vi.advanceTimersByTimeAsync(100);
    await stuck;
    pyodide.restart();
    await expect(loading).resolves.toBeUndefined();
  });
});
