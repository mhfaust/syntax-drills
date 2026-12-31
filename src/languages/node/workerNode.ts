import { gradeNode } from '@/languages/node/harness';
import type { NodePayload } from '@/languages/node/nodeTemplate';
import type { WorkerRequest, WorkerResponse } from '@/languages/shared/workerProtocol';

/* The DOM lib types `self` as Window; inside a worker it behaves like this. */
const scope = self as unknown as Worker;

/* A promise the learner's code left to fail by itself mustn't look like a broken worker. */
scope.addEventListener('error', (event) => event.preventDefault());
self.addEventListener('unhandledrejection', (event) => event.preventDefault());

scope.onmessage = async (event: MessageEvent<WorkerRequest<'node'>>) => {
  const request = event.data;
  let response: WorkerResponse;
  try {
    const result =
      request.type === 'load' ? null : await gradeNode(...(request.args as [NodePayload, string]));
    response = { id: request.id, ok: true, result };
  } catch (error) {
    response = { id: request.id, ok: false, error: String(error) };
  }
  scope.postMessage(response);
};
